# 결제 전에 — 생활가전 비교 가이드 사이트 (GitHub Pages)

공개 주소(루트 허브): https://gyeoljejeon.com/  
1탄 비데 글 주소: https://gyeoljejeon.com/bidet/  
저장소: https://github.com/beforeian/Before_buy (`main` 브랜치 루트 = 사이트 루트, GitHub Pages로 배포)

정적 사이트 하나로 바로 배포할 수 있는 **단일 기사 페이지**입니다.
외부 CDN·폰트·스크립트 요청이 없어 오프라인에서도 그대로 열립니다.

## 파일 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 루트 허브: 비교 글 16편·무료 계산기 6종 목록 + JSON-LD(CollectionPage·ItemList·Breadcrumb) |
| `bidet/index.html` | 1탄 비데 기사 본문 + 접근성 마크업 + JSON-LD(Article·Product·FAQPage·Breadcrumb) |
| `{slug}/index.html` | 2~16탄 비교 글(`humidifier`, `heater`, `airpurifier`, `vacuum`, `foodwaste`, `minidryer`, `carbonmat`, `dishwasher`, `capsule`, `toothbrush`, `steamer`, `airfryer`, `robotvacuum`, `kettle`, `drumwasher`) |
| `tools/` | 계산기 모음(허브)과 개별 계산기 6종 페이지(`electricity-bill`, `heater-cost`, `humidifier-runtime`, `filter-cost`, `room-sizing`, `rental-vs-buy`) |
| `style.css` | 디자인 토큰(라이트/다크 모드), 반응형 레이아웃, 애니메이션 |
| `bidet/app.js` | 비데 글 전기요금 계산기, 스티키 최저가 바, 읽기 진행률, 목차 스크롤스파이, 후기 바 차트 |
| `bidet/bidet-ambiance.webp` / `bidet/bidet-ambiance-800.webp` | AI 연출 이미지 (원본 1344px / 모바일 800px) |
| `bidet/bidet-ambiance.png` | 원본 PNG 폴백 (`downloads/before_buy_sample_image.png` 복사본) |
| `robots.txt`, `sitemap.xml` | 배포용 메타 파일 (`https://gyeoljejeon.com/` 주소 반영 완료) |
| `_headers` | Cloudflare Pages용 응답 헤더 (GitHub Pages에서는 무시됨) |
| `.nojekyll` | GitHub Pages에서 Jekyll 빌드 없이 정적 파일을 그대로 서빙 |

## 바로 배포하기

### GitHub Pages (현재 사용 중)
- `main` 브랜치 루트의 정적 파일을 그대로 서빙합니다. Pages 설정: Source = Deploy from a branch, Branch = `main` / `(root)`.
- `https://gyeoljejeon.com/` (프로젝트 저장소 `beforeian/Before_buy` → GitHub Pages 프로젝트 사이트).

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
4. 쿠팡 파트너스 CTA 연결 상태 확인 (아래 참고)

## 쿠팡 파트너스 CTA 연결 상태 (연결 완료)

모든 CTA 8곳(3초 결론 카드 2 · 모델별 정리 카드 2 · 우측 목차 2 · 하단 스티키 바 2)에
쿠팡 파트너스 간편링크가 연결되어 있습니다.

| 모델 | 쿠팡 파트너스 링크 | 연결되는 쿠팡 상품 |
|---|---|---|
| S1550AI | `https://link.coupang.com/a/jAxwGMkvBs` | 대림바스 DDS-S1550A (상품 7090186330) |
| S230A | `https://link.coupang.com/a/jAxyRBBxpk` | 대림바스 DDS-S23OA (상품 9579518001) |

CTA는 `js-cta` 없이 일반 링크(`target="_blank" rel="sponsored nofollow noopener noreferrer"`)로 새 탭에서 바로 열립니다.
링크를 바꿀 때는 모델별 4곳씩 `href`만 교체하면 됩니다. 프로토타입 안내 바와 링크 자리 안내 시트는 제거되었습니다.
대가성 문구(`쿠팡 파트너스 활동의 일환으로…`)는 제목 바로 아래와 푸터에 들어가 있습니다.

## 내용을 고칠 때

- **가격·스펙을 바꾸면** `bidet/index.html` 본문, 비교표, 3초 결론, 스티키 바, **JSON-LD**의 `offers.price`·`aggregateRating`까지 함께 맞춰 주세요.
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
