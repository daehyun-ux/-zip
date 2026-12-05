// 빌드 전에 실행: media/ 폴더의 그림마다 SHA-1을 계산해 joripspace/src/media.gen.js를 만든다 (design-final-fixes.md 4-5).
// 서버는 이 표로 /media/이름 에 답하고, 첫 화면 HTML의 /media/이름 주소에 ?v=해시 앞 10자리를 붙인다.
// 같은 그림이면 같은 해시, 그림을 바꾸면 해시가 바뀐다. 이 파일(media.gen.js)은 직접 고치지 않는다.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const dir = new URL("../media/", import.meta.url);
const names = readdirSync(dir).filter((n) => /^[a-z0-9-]+\.webp$/.test(n)).sort();
const rows = names.map((n, i) => {
  const sha1 = createHash("sha1").update(readFileSync(new URL(n, dir))).digest("hex");
  return { n, i, sha1 };
});
writeFileSync(
  new URL("../joripspace/src/media.gen.js", import.meta.url),
  "// scripts/media-gen.mjs가 만든 파일 (직접 고치지 말 것)\n" +
    rows.map((r) => `import m${r.i} from "../../media/${r.n}";`).join("\n") +
    "\n// 이름 → [그림, SHA-1]\nexport const MEDIA = {\n" +
    rows.map((r) => `  "${r.n}": [m${r.i}, "${r.sha1}"],`).join("\n") +
    "\n};\n"
);
console.log(`media: ${rows.length}개`);
