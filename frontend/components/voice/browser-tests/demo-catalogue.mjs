// The sample shops of the demo: invented people and invented carpets, only for the local database.
// The pictures are in demo-photos/, see CREDITS.md there. Every text describes what its picture shows.
// Ramlal (the demo login) is made in demo.mjs, because the tests use his orders.

const ready = (stock) => ({ kind: "ready", stock });
const made = (completion_days) => ({ kind: "made_to_order", completion_days });
const size = (width_ft, length_ft) => ({ width_ft, length_ft });

/** Each product has its picture `<key>` and two close-ups, `<key>-centre` and `<key>-corner`. */
export const CLOSE_UPS = ["", "-centre", "-corner"];

/** `atWork`: the picture `workshop-<key>`, shown as past work and at the top of the shop. */
export const SHOPS = [
  {
    key: "sunita", email: "sunita@demo.example",
    person: "Sunita Devi", shop: "Aangan Durries", place: "Khamaria", district: "Bhadohi",
    experience_years: 22, craft: "durrie", custom: true, workshop: true, apprentice: false,
    skills: "Flat-woven durries, woven stripes, undyed yarn",
    languages: "Hindi, Bhojpuri",
    story: "I started with one loom in our courtyard. Today five women of our lane weave here, and we decide together which orders we take.",
    hindi: "मैंने आँगन में एक करघे से शुरुआत की थी। आज मोहल्ले की पाँच महिलाएँ यहाँ साथ बुनती हैं।",
    atWork: { name: "At our durrie loom", text: "A patterned durrie in the making. The comb beats every row tight." },
    products: [
      { key: "sunita-natural", featured: true, name: "Natural Cream Durrie", price_inr: 6500, ...ready(6), ...size(5, 7), material: "mixed", custom: true,
        text: "Flat-woven in undyed cream and beige yarn, with quiet woven stripes, a darker edge and knotted tassels.", hindi: "बिना रंगे क्रीम और हल्के भूरे सूत की सादी दरी, गाँठ वाली झालर के साथ।" },
    ],
    workshops: [{ kind: "course", title: "Weave your first durrie", text: "Two days at the loom. You take home a small mat.", duration: "2 days", last: 1, capacity: 6, fee_inr: 900, in: 21 }],
  },
  {
    key: "imran", email: "imran@demo.example",
    person: "Imran Ansari", shop: "Ansari & Sons Carpets", place: "Gopiganj", district: "Bhadohi",
    experience_years: 27, craft: "knotted", custom: false, workshop: false, apprentice: true,
    skills: "Persian-style knotting, medallion designs, finishing and checking",
    languages: "Hindi, Urdu, English",
    story: "My grandfather, my father and now my two sons: we have always worked at the same looms. I sell what is finished and checked, and do not take special designs.",
    hindi: "दादा, पिता और अब मेरे दो बेटे: हम पीढ़ियों से एक ही करघों पर बुनते हैं। मैं केवल तैयार कालीन बेचता हूँ।",
    atWork: { name: "Checking a finished carpet", text: "Before a carpet is sold, I go over it by hand, knot by knot." },
    products: [
      { key: "imran-medallion", featured: true, name: "Shahi Red Medallion Carpet", price_inr: 68000, ...ready(1), ...size(6, 8), material: "wool",
        text: "Persian-style hand-knotted wool: a deep red field, a navy and ivory medallion, navy corners and a border of flowers.", hindi: "गहरे लाल रंग का हाथ से गाँठा ऊनी कालीन, बीच में नीला और क्रीम पदक।" },
      { key: "imran-rust", name: "Rust and Olive Medallion Carpet", price_inr: 39000, ...ready(2), ...size(5, 7), material: "wool",
        text: "A warm rust-red field with an ivory star medallion and soft olive corners. Hand-knotted wool with a short fringe.", hindi: "ईंट जैसे लाल रंग पर क्रीम पदक और हल्के जैतूनी कोने।" },
    ],
  },
  {
    key: "kavita", email: "kavita@demo.example",
    person: "Kavita Maurya", shop: "Studio Dhaga", place: "Varanasi", district: "Varanasi",
    experience_years: 12, craft: "knotted", custom: true, workshop: true, apprentice: false,
    skills: "Flower designs, matching colours, orders made to size",
    languages: "Hindi, English",
    story: "I studied design and came back to my mother's workshop. I draw the flowers and choose the wool, and she tells me when a colour is wrong.",
    hindi: "डिज़ाइन पढ़कर मैं माँ की कार्यशाला में लौटी। फूल मैं बनाती हूँ, और रंग हम साथ चुनते हैं।",
    atWork: { name: "Choosing the colours", text: "Every order starts at this table: we lay the wool side by side until the colours agree." },
    products: [
      { key: "kavita-garden", featured: true, name: "Blue Garden Carpet", price_inr: 46000, ...made(75), ...size(6, 8), material: "wool", custom: true,
        text: "Cream vines and large flowers all over a deep blue field, with small touches of coral. Hand-knotted wool, made for your room.", hindi: "गहरे नीले रंग पर क्रीम बेलें और बड़े फूल। आपके कमरे के नाप से बनता है।" },
    ],
    workshops: [{ kind: "demo", title: "An afternoon of colours", text: "See how the wool for one flower is chosen.", duration: "3 hours", last: 0, capacity: 10, fee_inr: 0, in: 14 }],
  },
];
