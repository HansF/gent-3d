import gzip, zipfile, json, struct, subprocess
from pathlib import Path

src = zipfile.ZipFile("../Gent-3D.zip")
out = Path("gent")
out.mkdir(exist_ok=True)
packs = {
    "gent-sint-pieters": {"Mensen":"Pendelaar Reiziger Bakfietser Student-fiets","Mobiliteit":"Elektrobus"},
    "watersportbaan": {"Waterleven":"Roeiboot SUP Kajak Zwaan","Mensen":"Jogger Student-fiets"},
    "people": {
        "Mensen": "Wandelaar Koper Student-rugzak Hondenbaas Rolstoel Fotograaf Buurtbewoner Forens Toerist Sjaal"
    },
    "korenmarkt": {
        "Mensen": "Fietser",
        "Gentse-Gevels": "Trapgevel Herenhuis Art-Nouveau Gildehuis",
        "Mobiliteit": "Hermelijn",
        "Natuur": "Linde-Zomer",
        "Gent-bij-Nacht": "Nachtlamp",
    },
    "graslei": {
        "Gentse-Monumenten": "Graslei",
        "Waterleven": "Zwaan Eend Kajak",
        "Mensen": "Bezoeker",
        "Gentse-Gevels": "Bord-Graslei",
    },
    "vrijdagmarkt": {
        "Gent-bij-Nacht": "Nachtlamp",
        "Gentse-Monumenten": "Artevelde",
        "Mensen": "Marktkramer",
        "Natuur": "Bloemperk Plataan-Herfst",
        "Gentse-Feesten": "Vlaggenlijn",
    },
    "kouter": {
        "Gentse-Feesten": "Carrousel Biertent Foodtruck Podium Vlaggenlijn Lampenslinger",
        "Mensen": "Muzikant Paar",
        "Natuur": "Bloemperk",
        "Gent-bij-Nacht": "Nachtlamp",
    },
}
for section, groups in packs.items():
    raw = bytearray()
    for group, names in groups.items():
        for name in names.split():
            lod = (
                1
                if group in ("Mensen", "Gentse-Gevels")
                or name in ("Graslei", "Hermelijn")
                else 0
            )
            data = src.read(f"{group}/LOD{lod}/{name}.glb")
            g = json.loads(data[20 : 20 + struct.unpack_from("<I", data, 12)[0]])
            print(
                name,
                len(data) // 1024,
                len(g["meshes"]),
                [a["name"] for a in g.get("animations", [])],
            )
            raw += name.encode() + b"\0" + struct.pack("<I", len(data)) + data
    (out / (section + ".bin")).write_bytes(gzip.compress(raw, mtime=0))
(out / "kasseien.webp").write_bytes(
    src.read("Straten-en-Materialen/Kasseien-albedo.webp")
)
(out / "REUSE.txt").write_bytes(src.read("Mensen/REUSE.txt"))
for name in "Cafe Markt Kanaal Park Trambel Station Rondvaart".split():
    data = src.read("Geluiden/" + name + ".wav")
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-i",
            "pipe:0",
            "-af",
            "loudnorm=I=-23:TP=-3:LRA=9",
            "-ar",
            "44100",
            "-b:a",
            "112k",
            str(out / (name + ".mp3")),
        ],
        input=data,
        check=True,
    )
