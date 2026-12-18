# 결제 전에 — 비데 비교 가이드 (GitHub Pages)

공개 주소: https://beforeian.github.io/Before_buy/  
저장소: https://github.com/beforeian/Before_buy (`main` 브랜치 루트 = 사이트 루트, GitHub Pages로 배포)

정적 사이트 하나로 바로 배포할 수 있는 **단일 기사 페이지** 프로토타입입니다.
외부 CDN·폰트·스크립트 요청이 없어 오프라인에서도 그대로 열립니다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 기사 본문 + 접근성 마크업 + JSON-LD(Article·Product·FAQPage·Breadcrumb) |
| `style.css` | 디자인 토큰(라이트/다크 모드), 반응형 레이아웃, 애니메이션 |
| `app.js` | 전기요금 계산기, 스티키 최저가 바, 읽기 진행률, 목차 스크롤스파이, 후기 바 차트, CTA 안내 시트 |
| `bidet-ambiance.webp` / `bidet-ambiance-800.webp` | AI 연출 이미지 (원본 1344px / 모바일 800px) |
| `bidet-ambiance.png` | 원본 PNG 폴백 (`downloads/before_buy_sample_image.png` 복사본) |
| `robots.txt`, `sitemap.xml` | 배포용 메타 파일 (`https://beforeian.github.io/Before_buy/` 주소 반영 완료) |
| `_headers` | Cloudflare Pages용 응답 헤더 (GitHub Pages에서는 무시됨) |
| `.nojekyll` | GitHub Pages에서 Jekyll 빌드 없이 정적 파일을 그대로 서빙 |

## 바로 배포하기

### GitHub Pages (현재 사용 중)
- `main` 브랜치 루트의 정적 파일을 그대로 서빙합니다. Pages 설정: Source = Deploy from a branch, Branch = `main` / `(root)`.
- `https://beforeian.github.io/Before_buy/` (프로젝트 저장소 `beforeian/Before_buy` → GitHub Pages 프로젝트 사이트).

### 다른 호스팅에서 배포하기

### Cloudflare Pages (추천 · 무료)
- **대시보드**: Workers & Pages → Create → Pages → Upload assets → 이 `site` 폴더를 끌어다 놓기 (빌드 명령 없음).
- **Git 연동**: Build command `(없음)`, Build output directory `site` (저장소 루트가 `site` 내용이면 `/`).
- **CLI**: `npx wrangler pages deploy site --project-name before-buy`

### Vercel
- **대시보드**: Add New → Project → 저장소 Import → Framework Preset `Other`, Root Directory `site`, Build Command `(없음)`.
- **CLI**: `npx vercel deploy site --prod`

### 배포 후 5분 체크리스트
1. 도메인을 바꾸면 `sitemap.xml`, `robots.txt`, `index.html`의 `og:image`·`twitter:image`·`og:url`·`canonical`·JSON-LD의 `url`/`@id`를 새 절대 URL로 교체
2. 네이버 서치어드바이저 · 구글 서치 콘솔에 사이트 등록, `sitemap.xml` 제출
3. 리치 결과 테스트(구글) / 스키마 검증기로 `FAQPage`·`Product` 확인
4. 쿠팡 파트너스 승인 링크로 CTA 교체 (아래 참고)

## 쿠팡 파트너스 CTA 연결 방법

프로토타입의 모든 CTA는 `class="... js-cta"`와 `data-slot="S1550AI|S230A"`를 가진 `<a href="#">` 자리 표시자입니다.
클릭하면 "쿠팡 파트너스 링크 자리" 안내 시트가 뜨고, 지금 확인된 판매처(네이버 스마트스토어)로 연결됩니다.

연결할 때는 각 CTA의 `href`를 파트너스 추적 링크로 바꾸고 **`js-cta` 클래스를 빼 주세요** (또는 `data-partner-live="true"` 추가).
`app.js`는 `js-cta`가 없는 링크를 건드리지 않으므로 그대로 새 탭에서 열립니다.

```html
<!-- 연결 전 (프로토타입) -->
<a class="btn btn--a btn--block js-cta" href="#" role="button" data-slot="S1550AI">S1550AI 쿠팡 최저가 보기 →</a>

<!-- 연결 후 -->
<a class="btn btn--a btn--block" href="https://link.coupang.com/a/실제링크" target="_blank" rel="sponsored nofollow noopener">S1550AI 쿠팡 최저가 보기 →</a>
```

CTA 위치: 3초 결론 카드(2) · 모델별 정리 카드(2) · 우측 목차(2) · 하단 스티키 바(2) — 총 8곳입니다.
대가성 문구(`쿠팡 파트너스 활동의 일환으로…`)는 제목 바로 아래와 푸터에 들어가 있습니다.

## 내용을 고칠 때

- **가격·스펙을 바꾸면** `index.html` 본문, 비교표, 3초 결론, 스티키 바, **JSON-LD**의 `offers.price`·`aggregateRating`까지 함께 맞춰 주세요.
- 전기요금 계산기의 기본값(소비전력·누진요금표)은 `app.js` 상단의 `W_A`, `W_B`, `electricityBill()`에 있습니다.
  - S1550AI 1,670W / S230A 870W, 한 달 30일, 한전 주택용 저압(부가세·전력기금 제외).
  - 기본 사용량 250kWh에서 하루 30분: S1550AI 약 5,400원, S230A 약 2,800원, 차이 약 2,600원 — 원고(`downloads/before_buy_sample_draft.txt`)의 값과 같습니다.
- 색·라운드·타이포는 `style.css`의 `:root` 토큰만 바꾸면 라이트/다크 모드에 함께 반영됩니다.
- 원고 원문: `downloads/before_buy_sample_draft.txt` · 이미지 원본: `downloads/before_buy_sample_image.png`

## 미니앱 미리보기

같은 `index.html`을 Pickle 미니앱으로도 올릴 수 있습니다(외부 요청 없음 · 모든 자산 상대경로).

```bash
mini-app create site/index.html --icon 🚽
```
