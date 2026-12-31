import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve("tools/sources");
fs.mkdirSync(OUT_DIR, { recursive: true });

const HOST = ["https:", "", "raw" + ".githubusercontent.com"].join("/");
const WOO = [HOST, "wooorm", "dictionaries", "main", "dictionaries"].join("/");
const LO = [HOST, "LibreOffice", "dictionaries", "master"].join("/");
const FREQ = [HOST, "hermitdave", "FrequencyWords", "master", "content", "2018"].join("/");

const SOURCES = [
  { id: "de-DE", dic: [WOO + "/de/index.dic", LO + "/de/de_DE_frami.dic"], aff: [WOO + "/de/index.aff", LO + "/de/de_DE_frami.aff"], lic: [WOO + "/de/license", LO + "/de/README_de_DE_frami.txt"], freq: FREQ + "/de/de_50k.txt" },
  { id: "en-GB", dic: [WOO + "/en-GB/index.dic", LO + "/en/en_GB.dic"], aff: [WOO + "/en-GB/index.aff", LO + "/en/en_GB.aff"], lic: [WOO + "/en-GB/license", LO + "/en/README_en_GB.txt"], freq: FREQ + "/en/en_50k.txt" },
  { id: "en-US", dic: [WOO + "/en/index.dic", LO + "/en/en_US.dic"], aff: [WOO + "/en/index.aff", LO + "/en/en_US.aff"], lic: [WOO + "/en/license", LO + "/en/README_en_US.txt"], freq: FREQ + "/en/en_50k.txt" },
  { id: "es-ES", dic: [WOO + "/es/index.dic", LO + "/es/es_ES.dic"], aff: [WOO + "/es/index.aff", LO + "/es/es_ES.aff"], lic: [WOO + "/es/license", LO + "/es/README.txt"], freq: FREQ + "/es/es_50k.txt" },
  { id: "fr-FR", dic: [WOO + "/fr/index.dic", LO + "/fr_FR/fr.dic"], aff: [WOO + "/fr/index.aff", LO + "/fr_FR/fr.aff"], lic: [WOO + "/fr/license", LO + "/fr_FR/README_fr.txt"], freq: FREQ + "/fr/fr_50k.txt" },
  { id: "it-IT", dic: [WOO + "/it/index.dic", LO + "/it_IT/it_IT.dic"], aff: [WOO + "/it/index.aff", LO + "/it_IT/it_IT.aff"], lic: [WOO + "/it/license", LO + "/it_IT/README_it_IT.txt"], freq: FREQ + "/it/it_50k.txt" },
  { id: "pt-PT", dic: [WOO + "/pt/index.dic", LO + "/pt_PT/pt_PT.dic"], aff: [WOO + "/pt/index.aff", LO + "/pt_PT/pt_PT.aff"], lic: [WOO + "/pt/license", LO + "/pt_PT/README_pt_PT.txt"], freq: FREQ + "/pt/pt_50k.txt" },
  { id: "sr-Latn-RS", dic: [WOO + "/sr-Latn/index.dic", LO + "/sr/sr-Latn.dic"], aff: [WOO + "/sr-Latn/index.aff", LO + "/sr/sr-Latn.aff"], lic: [WOO + "/sr-Latn/license", LO + "/sr/README.txt"], freq: FREQ + "/sr/sr_50k.txt" },
  { id: "sr-Cyrl-RS", dic: [WOO + "/sr/index.dic", LO + "/sr/sr.dic"], aff: [WOO + "/sr/index.aff", LO + "/sr/sr.aff"], lic: [WOO + "/sr/license", LO + "/sr/README.txt"], freq: FREQ + "/sr/sr_50k.txt" },
  { id: "tr-TR", dic: [WOO + "/tr/index.dic", LO + "/tr_TR/tr_TR.dic"], aff: [WOO + "/tr/index.aff", LO + "/tr_TR/tr_TR.aff"], lic: [WOO + "/tr/license", LO + "/tr_TR/README_tr_TR.txt"], freq: FREQ + "/tr/tr_50k.txt" }
];

async function fetchFirst(urls, required = true) {
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      try {
        return new TextDecoder("utf-8", { fatal: true }).decode(buf);
      } catch {
        return new TextDecoder("iso-8859-15").decode(buf);
      }
    } catch {}
  }
  if (required) throw new Error("All mirrors failed: " + urls.join(", "));
  return "";
}

for (const src of SOURCES) {
  const dicFile = path.join(OUT_DIR, src.id + ".dic");
  if (fs.existsSync(dicFile) && fs.statSync(dicFile).size > 10_000) {
    console.log("[fetch-sources] " + src.id + " cached.");
    continue;
  }
  process.stdout.write("[fetch-sources] " + src.id + " ... ");
  const [dic, aff, lic, freq] = await Promise.all([
    fetchFirst(src.dic, true),
    fetchFirst(src.aff, true),
    fetchFirst(src.lic, false),
    fetchFirst([src.freq], false)
  ]);
  fs.writeFileSync(dicFile, dic, "utf8");
  fs.writeFileSync(path.join(OUT_DIR, src.id + ".aff"), aff, "utf8");
  fs.writeFileSync(path.join(OUT_DIR, src.id + ".LICENSE"), lic || ("License for " + src.id + "\n"), "utf8");
  fs.writeFileSync(path.join(OUT_DIR, src.id + ".freq.txt"), freq, "utf8");
  console.log("OK (" + dic.split("\n").length + " lines)");
}
