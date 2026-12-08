# SmartHelmet CAD Studio

KCs ABE 산업용 안전모 비파괴 모듈 설계를 위한 **웹 기반 3D/2D CAD · 초보자 배선 가이드 · 실시간 시뮬레이션 스튜디오**입니다.

---

## 1. 주요 기능 (4개 스튜디오 탭)

1. **3D 모델링 · 분해도 · 텔레메트리**
   * KCs ABE 안전모 모체 + 탈부착 지오데식 폴리곤 외피(닫힘/반투명/열림 전환)
   * 폭발 분해도 슬라이더, 부품별 3D 핀셋 검사, 6챕터 시네마틱 프리젠테이션 및 MP4/WebM 내보내기
   * D3.js 기반 내·외부 온습도/낙하 거리 실시간 그래프 및 무게·무게중심(CoG)·소비전력 자동 산출
2. **2D 설계 도면 & 레고식 조립 매뉴얼**
   * KS 규격 4-뷰 정투상도(평면·정면·우측면·배면), 치수선, BOM 테이블, SVG/PNG 다운로드
   * 6단계 순서별 조립 안내서
3. **부품 및 배선도 (초보자 1:1 가이드 + 2D 시뮬레이터 + Dual-Sheet 회로도)**
   * **초보자 1:1 쉬운 배선도**: 부품별 단독 핀 도해, 4핀 택트 스위치 대각선 오결선 방지 일러스트, 12단계 체크리스트
   * **Arduino Uno R3 ↔ ATmega128 (TPK-128V2.4) 연장 통신선 설계**: 30cm / 1.5m / 3m / 5m+ 거리별 연장 하네스 가이드 (`TX+GND` 트위스트, `330Ω` 보호저항, ISP 분리 주의)
   * **Sheet 01 (Arduino Uno R3) & Sheet 02 (ATmega128 TPK-128V2.4)** 정밀 SVG 회로도 및 BOM
4. **펌웨어 · 16×16 체감온도 시뮬레이터**
   * 헬멧(`SmartHelmet_Arduino.ino`) 및 중앙 관제(`main.c`, `tpk_lcd8.h`) 소스 열람·복사·다운로드
   * 내/외부 온습도(`DHT11/22`) 슬라이더로 `HI_in >= HI_out + 3.0°C` 열축적 경보 실시간 시뮬레이션

---

## 2. 로컬 실행 · 테스트 · 빌드

> Node.js 20+ (권장 Node 22)

```bash
npm install --legacy-peer-deps
npm run dev
```

* 타입 검사: `npm run lint`
* 공학 단위 테스트: `npm test`
* 프로덕션 빌드: `npm run build`
* 오프라인 단일 HTML 실행본 빌드: `npm run build:standalone` → [SmartHelmet_CAD.html](SmartHelmet_CAD.html) (인터넷·서버 없이 더블클릭 즉시 실행)

---

## 3. GitHub Pages 자동 배포

[.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml)이 포함되어 있습니다.

1. GitHub 저장소 생성 후 이 폴더의 전체 파일을 업로드 (`main` 또는 `master` 브랜치)
2. 저장소 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 선택
3. 자동 빌드 후 `https://<사용자아이디>.github.io/<저장소이름>/` 주소로 웹 CAD 앱이 배포됩니다.

---

## 4. PC 실시간 진단기 · 최종 발표 자료 · 실측 검증 결과

* **PC 실시간 회로 진단기 (`tools/`)**:
  * [SmartHelmet_CircuitTester.ps1](tools/SmartHelmet_CircuitTester.ps1): 배선 단선·오결선 실시간 점검 및 100ms 센서 CSV 자동 기록
  * [Export_Last4Min_Graph.ps1](tools/Export_Last4Min_Graph.ps1): 실측 로그 기반 4분 구간 7채널 트리거 그래프 생성 ([SmartHelmet_Last4Min_Data.csv](tools/data/SmartHelmet_Last4Min_Data.csv))
* **최종 발표 포스터 & 가이드 (`poster/`)**:
  * [4팀_포스터.pdf](poster/4팀_포스터.pdf), [4팀_발표가이드.pdf](poster/4팀_발표가이드.pdf), [발표_가이드_및_영상_매핑.md](poster/발표_가이드_및_영상_매핑.md)
* **실물 4분 연속 통합 실측 (2026-12-03, N=1,664 샘플)**:
  * 초음파 정상 수신 `100.0%` (1,664/1,664), 크로스토크·미연결 오탐 `0건` (개선 전 526건 대비 `−100%`), 정지 거리 변동계수 CV `0.61%` (`177.44 ± 1.07 cm`)
  * 낙하물(`FALL`) 6회(누적 33.7s, 최소 27cm), 열사병(`HEAT`) 3회(누적 13.6s, 최대 체감온도 40.4°C), 5방향 충격(`N·D6`) 1회 무간섭 분리 검출
