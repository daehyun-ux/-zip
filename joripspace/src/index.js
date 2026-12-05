// 먹어봤.zip — 조립스페이스 서버 (Hono)
// 사이트 파일(index.html, 폰트, 아이콘, manifest, og.png)을 서버 번들 안에 넣어 그대로 응답한다.
// 화면 수정은 index.html에서 하고, `npm run build`로 다시 묶는다.
// 새 파일(이미지 등)을 사이트에 추가하면 아래 import와 files 목록에도 한 줄씩 추가해야 한다.
// 관리자 기능(design-admin.md): 로그인은 auth.js, 관리자 API는 admin-api.js, 방문자 화면·영수증·휴지통 비우기는 site.js
import { Hono } from "hono";
import { mountAuth } from "./auth.js";
import { adminApi } from "./admin-api.js";
import { site } from "./site.js";
import { mountAdminPages } from "./admin-pages.js";
import manifest from "../../manifest.webmanifest";
import og from "../../og.png";
import font400 from "../../fonts/meogeobom-400.woff2";
import font700 from "../../fonts/meogeobom-700.woff2";
import font800 from "../../fonts/meogeobom-800.woff2";
import fav32 from "../../icon5-favicon-32.png";
import apple180 from "../../icon5-apple-180.png";
import icon192 from "../../icon5-192.png";
import icon512 from "../../icon5-512.png";
import maskable512 from "../../icon5-maskable-512.png";
import { MEDIA } from "./media.gen.js";

const app = new Hono();

const DAY = "public, max-age=86400";
const YEAR = "public, max-age=31536000, immutable";

// 주소 → [파일 내용, 파일 종류, 캐시 시간]
const files = {
  "/manifest.webmanifest": [manifest, "application/manifest+json; charset=utf-8", DAY],
  "/og.png": [og, "image/png", DAY],
  "/fonts/meogeobom-400.woff2": [font400, "font/woff2", YEAR],
  "/fonts/meogeobom-700.woff2": [font700, "font/woff2", YEAR],
  "/fonts/meogeobom-800.woff2": [font800, "font/woff2", YEAR],
  "/icon5-favicon-32.png": [fav32, "image/png", DAY],
  "/icon5-apple-180.png": [apple180, "image/png", DAY],
  "/icon5-192.png": [icon192, "image/png", DAY],
  "/icon5-512.png": [icon512, "image/png", DAY],
  "/icon5-maskable-512.png": [maskable512, "image/png", DAY],
};

// 로그인·로그아웃 (/api/admin/login, /api/admin/logout, /api/admin/status)
mountAuth(app);
// 관리자 API: 로그인한 관리자만
app.route("/api/admin", adminApi);
// 관리자 화면 (/admin, /admin/login, /admin/new, /admin/edit/:id, /admin/trash, /admin/preview)
mountAdminPages(app);
// 방문자 화면(/), 이미지, 영수증, 예약 작업
app.route("/", site);

for (const [path, [body, type, cache]] of Object.entries(files)) {
  app.get(path, (c) => c.body(body, 200, { "Content-Type": type, "Cache-Control": cache }));
}

// 만화·사진 그림 (design-final-fixes.md 4-5): ?v가 그림 내용과 맞을 때만 1년 immutable, 아니면 1일.
// If-None-Match가 ETag와 맞으면(W/ 무시, 여러 개·* 허용) 본문 없이 304.
app.get("/media/:name", (c) => {
  const name = c.req.param("name");
  if (!Object.hasOwn(MEDIA, name)) return c.text("Not found", 404); // constructor·__proto__ 같은 이름이 500 나지 않게
  const m = MEDIA[name];
  const [body, sha1] = m;
  const etag = `"${sha1}"`;
  const headers = {
    "Content-Type": "image/webp",
    "Cache-Control": c.req.query("v") === sha1.slice(0, 10) ? YEAR : DAY,
    ETag: etag,
  };
  const inm = c.req.header("If-None-Match");
  if (inm && inm.split(",").some((t) => (t = t.trim()) === "*" || t.replace(/^W\//, "") === etag)) {
    return c.body(null, 304, headers);
  }
  return c.body(body, 200, headers);
});

// 없는 주소: 사이트 색·폰트로 꾸민 작은 404 화면 (design-qa-21 19번). 폰트는 사이트가 이미 받은 /fonts/ 파일이라 새 요청이 거의 없음
// 그림 주소(/images/, /media/)는 화면이 아니라 그림 자리라 글자로 둠
const NOT_FOUND_HTML = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>404 · 먹어봤.zip</title>
<style>@font-face{font-family:"Meogeobom";font-weight:800;font-display:swap;src:url(/fonts/meogeobom-800.woff2) format("woff2")}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#FFF8F2;color:#1B1A19;font-family:"Meogeobom",-apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif;text-align:center}
main{padding:0 20px;width:100%;max-width:420px;box-sizing:border-box}h1{margin:0;font-size:72px;font-weight:800;color:#FF5A36;line-height:1}
p{margin:14px 0 28px;font-size:17px;font-weight:800;color:#6E6A64}
a{display:flex;align-items:center;justify-content:center;min-height:56px;border-radius:16px;background:#FF5A36;color:#fff;font-size:17px;font-weight:800;text-decoration:none}</style></head>
<body><main><h1>404</h1><p>찾는 파일이 이 압축 파일 안에 없어.</p><a href="/">처음으로</a></main></body></html>`;
app.notFound((c) => {
  if (/^\/(images|media)\//.test(c.req.path)) return c.text("Not found", 404);
  return c.html(NOT_FOUND_HTML, 404, { "Cache-Control": "no-store" });
});

// 예상 못 한 오류: 요청 내용·쿠키는 기록하지 않고 오류 번호만 남김
app.onError((err, c) => {
  const errorId = crypto.randomUUID();
  console.error("request_failed", errorId, err && err.name);
  if (c.req.path.startsWith("/api/")) return c.json({ error: "server_error", message: "저장 못 했어. 잠시 뒤 다시 해줘", errorId }, 500);
  return c.text("잠시 문제가 생겼어. 잠시 뒤 다시 열어줘", 500);
});

export default app;
