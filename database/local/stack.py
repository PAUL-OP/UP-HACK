"""A small local Supabase, for tests only. Never use it for real people.

Real: Postgres and PostgREST (the part of Supabase that answers database calls).
Stand-ins written here: login (/auth/v1) and file storage (/storage/v1). They answer
like Supabase for the few calls this app makes, so they prove nothing about
Supabase's own login and storage.

    python database/local/stack.py --port 8500      (Ctrl+Z and Enter stops it)

Needs KALASETU_LOCAL_DB, a folder with postgres, postgrest.exe and psycopg (see
docs/shivam/marketplace-setup.md). Every start begins with an empty database.
"""

import argparse
import hashlib
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

TOOLS = Path(os.environ.get("KALASETU_LOCAL_DB", r"D:\UP WALA HACK\_local-db"))
sys.path.insert(0, str(TOOLS / "pylib"))

import httpx  # noqa: E402
import jwt  # noqa: E402
import psycopg  # noqa: E402
import uvicorn  # noqa: E402
from fastapi import FastAPI, Request, Response  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import JSONResponse, RedirectResponse  # noqa: E402

DATABASE = Path(__file__).resolve().parents[1]
PG = TOOLS / "node_modules/@embedded-postgres/windows-x64/native"
SECRET = "local-tests-only-not-a-real-secret-0123456789"
FILES = [DATABASE / "local/supabase_parts.sql", DATABASE / "schema.sql", DATABASE / "002_marketplace.sql",
         DATABASE / "003_opportunities_prep.sql", DATABASE / "004_group_buying.sql"]


def token(role: str, user: str | None = None, version: int = 0, seconds: int = 3600) -> str:
    claims = {"role": role, "exp": int(time.time()) + seconds}
    if user:
        claims |= {"sub": user, "aud": "authenticated", "version": version}
    return jwt.encode(claims, SECRET, "HS256")


ANON_KEY = token("anon", seconds=10**8)
SERVICE_KEY = token("service_role", seconds=10**8)


def start_postgres(folder: Path, port: int) -> str:
    data = folder / "data"
    run = {"check": True, "stdout": subprocess.DEVNULL, "stderr": subprocess.DEVNULL, "stdin": subprocess.DEVNULL}
    subprocess.run([PG / "bin/initdb.exe", "-D", data, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C"], **run)
    options = f"-p {port} -c listen_addresses=127.0.0.1 -c shared_buffers=32MB -c max_connections=40 -c fsync=off"
    subprocess.run([PG / "bin/pg_ctl.exe", "-D", data, "-w", "-l", folder / "pg.log", "-o", options, "start"], **run)
    return f"postgresql://postgres@127.0.0.1:{port}/postgres"


def stop_postgres(folder: Path) -> None:
    subprocess.run([PG / "bin/pg_ctl.exe", "-D", folder / "data", "-m", "immediate", "stop"],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, stdin=subprocess.DEVNULL)


def make_app(db: str, rest: str) -> FastAPI:
    app = FastAPI()
    app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"], expose_headers=["*"])
    client = httpx.Client(base_url=rest, timeout=20)

    def who(request: Request) -> dict | None:
        try:
            raw = request.headers.get("authorization", "").removeprefix("Bearer ")
            return jwt.decode(raw, SECRET, ["HS256"], options={"verify_aud": False})
        except jwt.PyJWTError:
            return None

    def user_json(user: str, email: str) -> dict:
        return {"id": user, "aud": "authenticated", "role": "authenticated", "email": email,
                "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T00:00:00Z"}

    def session(user: str, email: str, version: int) -> dict:
        refresh = jwt.encode({"sub": user, "email": email, "version": version, "refresh": True}, SECRET, "HS256")
        return {"access_token": token("authenticated", user, version), "token_type": "bearer", "expires_in": 3600,
                "expires_at": int(time.time()) + 3600, "refresh_token": refresh, "user": user_json(user, email)}

    def refuse(status: int, code: str) -> JSONResponse:
        return JSONResponse({"code": status, "error_code": code, "msg": code}, status)

    def scramble(password: str, salt: str) -> str:
        return salt + ":" + hashlib.scrypt(password.encode(), salt=salt.encode(), n=1024, r=8, p=1).hex()

    @app.post("/auth/v1/signup")
    async def signup(request: Request):
        body = await request.json()
        if len(body["password"]) < 6:
            return refuse(422, "weak_password")
        with psycopg.connect(db) as conn:
            row = conn.execute("insert into auth.users (email, password) values (%s, %s) on conflict do nothing returning id::text",
                               (body["email"].lower(), scramble(body["password"], secrets.token_hex(8)))).fetchone()
        return session(row[0], body["email"].lower(), 0) if row else refuse(422, "user_already_exists")

    @app.post("/auth/v1/token")
    async def login(request: Request, grant_type: str):
        body = await request.json()
        with psycopg.connect(db) as conn:
            if grant_type == "refresh_token":
                try:
                    old = jwt.decode(body["refresh_token"], SECRET, ["HS256"])
                except jwt.PyJWTError:
                    return refuse(400, "refresh_token_not_found")
                row = conn.execute("select id::text, email, version from auth.users where id = %s", (old["sub"],)).fetchone()
                return session(*row) if row and row[2] == old["version"] else refuse(400, "refresh_token_not_found")
            row = conn.execute("select id::text, email, version, password from auth.users where email = %s", (body["email"].lower(),)).fetchone()
        if not row or scramble(body["password"], row[3].split(":")[0]) != row[3]:
            return refuse(400, "invalid_credentials")
        return session(*row[:3])

    @app.get("/auth/v1/user")
    def get_user(request: Request):
        me = who(request)
        if not me or "sub" not in me:
            return refuse(403, "bad_jwt")
        with psycopg.connect(db) as conn:
            return user_json(me["sub"], conn.execute("select email from auth.users where id = %s", (me["sub"],)).fetchone()[0])

    @app.put("/auth/v1/user")
    async def change_user(request: Request):
        me, body = who(request), await request.json()
        if not me or "sub" not in me:
            return refuse(403, "bad_jwt")
        with psycopg.connect(db) as conn:
            row = conn.execute("update auth.users set password = %s where id = %s returning email",
                               (scramble(body["password"], secrets.token_hex(8)), me["sub"])).fetchone()
        return user_json(me["sub"], row[0])

    @app.post("/auth/v1/logout")
    def logout(request: Request):
        me = who(request)
        if me and "sub" in me:
            with psycopg.connect(db) as conn:
                conn.execute("update auth.users set version = version + 1 where id = %s", (me["sub"],))
        return Response(status_code=204)

    @app.post("/auth/v1/recover")
    def recover():
        return {}  # Supabase sends an email here

    @app.get("/test/recovery-link")
    def recovery_link(email: str, to: str):
        """What a click on the link in that email does."""
        with psycopg.connect(db) as conn:
            s = session(*conn.execute("select id::text, email, version from auth.users where email = %s", (email,)).fetchone())
        return RedirectResponse(f"{to}#access_token={s['access_token']}&refresh_token={s['refresh_token']}"
                                f"&expires_in=3600&expires_at={s['expires_at']}&token_type=bearer&type=recovery")

    @app.api_route("/storage/v1/object/{path:path}", methods=["GET", "POST", "DELETE"])
    async def files(request: Request, path: str):
        me = who(request)
        if me is None:
            return refuse(400, "bad_jwt")
        bucket, _, name = path.removeprefix("authenticated/").partition("/")
        data = await request.body()
        with psycopg.connect(db) as conn:  # the policies decide, as in Supabase
            limits = conn.execute("select file_size_limit, allowed_mime_types from storage.buckets where id = %s", (bucket,)).fetchone()
            import json
            conn.execute("select set_config('request.jwt.claims', %s, true)", (json.dumps(me),))
            conn.execute("set local role " + ("authenticated" if me["role"] == "authenticated" else "anon"))
            try:
                if request.method == "POST":
                    if len(data) > limits[0] or request.headers.get("content-type") not in limits[1]:
                        return refuse(400, "invalid_file")
                    conn.execute("insert into storage.objects (bucket_id, name, owner_id, content) values (%s, %s, %s, %s)",
                                 (bucket, name, me.get("sub"), data))
                    return {"Key": path}
                sql = "select content" if request.method == "GET" else "delete"
                end = "" if request.method == "GET" else " returning content"
                row = conn.execute(f"{sql} from storage.objects where bucket_id = %s and name = %s{end}", (bucket, name)).fetchone()
                return Response(bytes(row[0]), media_type="image/jpeg") if row else refuse(400, "not_found")
            except psycopg.Error as error:
                conn.rollback()
                return refuse(400, type(error).__name__)

    @app.api_route("/rest/v1/{path:path}", methods=["GET", "POST", "PATCH", "DELETE"])
    async def database(request: Request, path: str):
        keep = {k: v for k, v in request.headers.items() if k in ("authorization", "content-type", "prefer", "accept", "range")}
        body = await request.body()
        import anyio
        reply = await anyio.to_thread.run_sync(lambda: client.request(
            request.method, "/" + path, params=str(request.url.query), content=body, headers=keep))
        return Response(reply.content, reply.status_code, {k: v for k, v in reply.headers.items() if k in ("content-type", "content-range")})

    return app


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8500)
    port = parser.parse_args().port
    folder = Path(tempfile.mkdtemp(prefix="run-", dir=TOOLS))
    rest = None
    try:
        db = start_postgres(folder, port + 1)
        with psycopg.connect(db, autocommit=True) as conn:
            for file in FILES:
                conn.execute(file.read_text(encoding="utf-8"))
        rest = subprocess.Popen([TOOLS / "pgrst14/postgrest.exe"], stdin=subprocess.DEVNULL, stdout=open(folder / "rest.log", "w"), stderr=subprocess.STDOUT, env=os.environ | {
            "PGRST_DB_URI": f"postgresql://authenticator@127.0.0.1:{port + 1}/postgres", "PGRST_DB_SCHEMAS": "public",
            "PGRST_DB_ANON_ROLE": "anon", "PGRST_JWT_SECRET": SECRET, "PGRST_SERVER_PORT": str(port + 2),
            "PGRST_SERVER_HOST": "127.0.0.1", "PGRST_DB_POOL": "10", "PATH": f"{PG / 'bin'};{os.environ['PATH']}"})
        for _ in range(100):  # until it has read the tables
            time.sleep(0.2)
            if rest.poll() is not None:
                sys.exit("PostgREST stopped: " + (folder / "rest.log").read_text())
            try:
                if httpx.get(f"http://127.0.0.1:{port + 2}/artisans", timeout=2).status_code == 200:
                    break
            except httpx.HTTPError:
                pass
        else:
            sys.exit("PostgREST did not start: " + (folder / "rest.log").read_text())
        print(f"READY url=http://127.0.0.1:{port} db={db}", flush=True)
        server = uvicorn.Server(uvicorn.Config(make_app(db, f"http://127.0.0.1:{port + 2}"), host="127.0.0.1", port=port, log_level="warning"))

        def stop_with_parent() -> None:  # Windows cannot ask a child politely, so a closed input means stop
            sys.stdin.read()
            server.should_exit = True

        threading.Thread(target=stop_with_parent, daemon=True).start()
        server.run()
    finally:
        if rest:
            rest.kill()
            rest.wait()
        stop_postgres(folder)
        shutil.rmtree(folder, ignore_errors=True)


if __name__ == "__main__":
    main()
