# 인사지원팀 대시보드

인사지원팀(교육·채용·보상·노무) 담당자들이 함께 접속해 파트별 일정과 업무 진행을 한 화면에서 관리하는 웹 대시보드입니다.
현재는 **교육** 파트가 운영 중이고, 채용·보상·노무 파트는 메뉴와 안내 화면만 준비되어 있습니다.
기획 내용은 [PRD.md](PRD.md)를 참고하세요.

## 기술 스택

| 구분 | 사용 기술 |
| --- | --- |
| 화면 | Next.js 16 (App Router), Tailwind CSS, shadcn/ui |
| DB·로그인·파일 | Supabase |
| 배포 | Vercel |

## 진행 현황

| 단계 | 내용 | 상태 |
| --- | --- | --- |
| 0 | 프로젝트 뼈대, 왼쪽 메뉴 7개 | 완료 |
| 1 | 데이터베이스 테이블·RLS·초기 데이터 | 완료 |
| 2 | 로그인·권한 (초대 방식, 관리자/담당자) | 완료 |
| 3 | 교육과정·차수와 연간 일정 | 완료 (연간 일정·전년도 복사·교육 등록/수정·엑셀 일괄 업로드) |
| 4 | 체크리스트와 업무 보드 | 예정 |
| 5 | 교육생 관리 | 예정 |
| 6 | 홈 화면 | 예정 |
| 7 | 예산·정산, 업체, 자료실 | 예정 |
| 8 | 배포 | 운영 배포·GitHub 자동 배포 연결 완료 |

운영 주소: [edu-dashboard-rho.vercel.app](https://edu-dashboard-rho.vercel.app)

## 운영 주소 사용량과 요금제

2026-12-04 기준 Vercel의 `edu-park/edu-dashboard`는 무료 **Hobby** 요금제입니다.
아래는 운영 주소에 접속할 때 관련되는 주요 한도입니다. 한도는 **방문자 수가 아니라
Vercel 팀의 전체 사용량**으로 계산되며, 한 사람이 화면을 여러 번 열면 요청과 전송량도
여러 번 쌓입니다. 숫자와 정책은 바뀔 수 있으므로 장애를 판단할 때 공식 문서와 대시보드의
현재 값을 다시 확인하세요.

| 서비스·항목 | 무료 한도 | 무엇이 쌓이는가 |
| --- | --- | --- |
| Vercel Fast Data Transfer | 월 100 GB | 웹사이트에서 방문자에게 전송한 데이터 |
| Vercel CDN Requests | 월 100만 건 | 캐시된 요청을 포함한 웹사이트 요청 |
| Vercel Function Invocations | 월 100만 회 | 서버에서 실행되는 함수 호출 |
| Vercel Fast Origin Transfer | 월 10 GB | CDN과 Vercel 서버 함수 사이의 전송량 |
| Vercel 배포 | 하루 100회 | GitHub 푸시 등으로 생성한 배포 |

출처: [Vercel Hobby 요금제와 한도](https://vercel.com/docs/plans/hobby).
Hobby 한도를 초과하면 해당 기능이나 배포가 중단될 수 있으며, 대부분의 경우 다시
사용하려면 30일이 지나기를 기다리거나 유료 요금제로 전환해야 합니다.
**업무용 운영에도 중요한 제한이 있습니다.** Vercel은 Hobby를 개인·비상업적 사용으로
제한합니다. 이 대시보드를 회사 업무에 정식으로 사용한다면 사용량이 적어도 Vercel
**Pro 이상**을 검토해야 합니다. [Vercel 사용 정책](https://vercel.com/docs/limits/fair-use-guidelines).

로그인과 데이터 저장은 Vercel과 별도로 Supabase를 사용합니다. **Supabase 프로젝트가
Free 요금제라면** 주요 한도는 다음과 같습니다. 현재 Supabase 조직의 실제 요금제는
[Supabase 대시보드](https://supabase.com/dashboard/project/tyshyelnfdhqyddiazeg)에서 확인하세요.

| 항목 | Supabase Free 한도 | 영향 |
| --- | --- | --- |
| 월간 활성 사용자(MAU) | 5만 명 | 한 달 동안 로그인·인증한 사용자 수 |
| 데이터베이스 크기 | 프로젝트당 500 MB | 교육 일정·담당자·교육생 기록 등 |
| Egress | 월 5 GB | Supabase에서 외부로 나가는 데이터 |
| 파일 저장 용량 | 1 GB | 업로드한 파일을 사용하는 경우 |
| 기본 인증 메일 | 프로젝트 전체에서 시간당 2통 | 초대·비밀번호 재설정 등 Supabase가 보내는 메일 |

출처: [Supabase Free 사용량](https://supabase.com/docs/guides/platform/billing-on-supabase),
[인증 메일 발송 제한](https://supabase.com/docs/guides/auth/rate-limits).
Supabase의 Free 프로젝트는 사용량이 매우 적으면 약 7일 뒤 일시 정지될 수도 있습니다.
그때는 Supabase 대시보드에서 프로젝트를 복원해야 하며, 지속적인 운영이 필요하면
유료 요금제를 검토하세요. [Supabase 프로젝트 일시 정지 안내](https://supabase.com/docs/guides/platform/free-project-pausing).

### 사용량 확인과 유료 전환 판단

1. [Vercel 대시보드](https://vercel.com/dashboard)에서 `edu-park` 팀을 선택하고
   **Usage**를 엽니다. 최근 30일 기준으로 `edu-dashboard` 프로젝트의 전송량,
   요청 수, 함수 호출을 확인합니다. [사용량 화면 안내](https://vercel.com/docs/pricing/manage-and-optimize-usage).
2. [Supabase 프로젝트 대시보드](https://supabase.com/dashboard/project/tyshyelnfdhqyddiazeg)에서
   조직의 요금제와 **Usage/Billing**을 확인하고, 인증 메일 문제는 **Authentication > Rate Limits**도 확인합니다.
3. 접속이 안 될 때는 Vercel의 배포 상태·사용량 알림과 Supabase 프로젝트 상태를 각각
   확인합니다. 초대 메일만 실패한다면 웹 접속 한도와 별개로 기본 메일 제한일 수 있습니다.
   로그인 화면에 **이메일 또는 비밀번호가 올바르지 않습니다**라고 나오면 먼저 계정과
   비밀번호, Vercel에 연결된 Supabase 프로젝트를 확인합니다.
4. 무료 한도에 가까워지거나, 초대 메일 제한이 운영에 방해되거나, Supabase 프로젝트
   일시 정지가 곤란하다면 해당 서비스의 유료 요금제 또는 별도 메일 발송 서비스를
   검토합니다. Vercel의 업무용 사용 여부는 사용량과 별도로 판단합니다.

## 처음 실행하기

화면만 미리 보려면 `Preview.bat`을 실행하세요. Supabase 설정 없이도 메뉴와 현재 구현된 화면이 열립니다. 이 모드에서는 로그인과 데이터 저장을 사용할 수 없습니다. 아직 구현되지 않은 메뉴에는 안내 화면이 표시됩니다. Supabase 연결 후에는 `Run.bat`을 실행합니다.
`Run.bat`은 시작할 때 `git pull --ff-only`로 최신 코드를 확인하며, 필요한 패키지가 바뀐 경우에만 다시 설치합니다. Git UI가 없어도 `git_pull.bat`을 더블클릭해 코드만 업데이트할 수 있습니다. 로컬 수정 사항이 있어 자동 업데이트가 실패하면 파일을 덮어쓰지 않고 실행을 중단합니다.

실제 로그인과 데이터 저장을 사용하려면 아래 순서로 Supabase를 연결합니다.

1. [Node.js](https://nodejs.org) LTS 버전을 설치합니다.
2. 패키지를 설치합니다.

   ```bash
   npm install
   ```

3. 프로젝트 폴더에서 `.env.example`을 `.env.local`로 복사하고 아래 값을 채웁니다. 다른 컴퓨터에서도 이 단계를 다시 해야 합니다. `.env.local`은 GitHub에 올라가지 않습니다.

   | 이름 | 값 |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Publishable key (`sb_publishable_...`) |
   | `NEXT_PUBLIC_SITE_URL` | 접속 주소 (로컬은 `http://localhost:3000`) |
   | `SUPABASE_SECRET_KEY` | Supabase Secret key — 담당자 초대에만 사용, 절대 공유 금지 |

4. 개발 서버를 실행하고 브라우저에서 `http://localhost:3000`을 엽니다.

   ```bash
   npm run dev
   ```

## 데이터베이스 준비

Supabase 대시보드의 **SQL Editor**에서 순서대로 실행합니다.

1. [`supabase/sql/001_init.sql`](supabase/sql/001_init.sql) — 테이블 11개, RLS 정책, 교육 유형 5개와 체크리스트 템플릿
2. [`supabase/sql/002_first_admin.sql`](supabase/sql/002_first_admin.sql) — 첫 관리자 등록 (파일 안내에 따라 이름·이메일을 바꿔서 1회 실행)
3. [`supabase/sql/003_settings_access.sql`](supabase/sql/003_settings_access.sql) — 기존 프로젝트의 사용자 목록 조회 권한을 관리자/본인으로 제한 (1회 실행)
4. [`supabase/sql/004_annual_schedule.sql`](supabase/sql/004_annual_schedule.sql) — 연간 일정용 추가 항목: 교육 대분류, 연수원·강사 테이블, 담당자 이름 조회, 전년도 교육 복사 함수 (여러 번 실행해도 안전)
5. [`supabase/sql/005_program_form.sql`](supabase/sql/005_program_form.sql) — 교육 등록·수정 화면의 저장 함수 (여러 번 실행해도 안전)
6. [`supabase/sql/006_excel_import.sql`](supabase/sql/006_excel_import.sql) — 엑셀 일괄 업로드 함수 (여러 번 실행해도 안전, 없으면 한 건씩 등록으로 대체)
7. [`supabase/sql/007_program_review.sql`](supabase/sql/007_program_review.sql) — 교육 수정 화면의 '교육 결과·회고' 기록 (여러 번 실행해도 안전)
8. [`supabase/sql/008_calendar_display.sql`](supabase/sql/008_calendar_display.sql) — 홈 달력·간트 차트의 표시 색상과 주요 일정·시험 표시 (여러 번 실행해도 안전)
9. [`supabase/sql/009_calendar_events.sql`](supabase/sql/009_calendar_events.sql) — 홈 월간 달력의 외부 일정(미팅 등). 연간 일정에는 나오지 않음 (여러 번 실행해도 안전)

그 다음 담당자는 앱의 **설정 > 사용자 관리**에서 관리자가 이메일로 초대합니다.
Supabase 기본 메일은 프로젝트 전체에서 시간당 2통까지만 발송됩니다. 한도에 걸리면
같은 화면에서 **초대 링크 만들기**를 눌러 나온 링크를 초대받을 사람에게 직접
전달할 수 있습니다. 이 링크는 로그인에 쓰이는 일회성 링크이므로 해당 사람에게만
전달합니다. 여러 사람에게 메일로 초대하려면 Supabase에 별도 SMTP를 설정합니다.

초대 메일을 보내기 전에 Supabase **Authentication > URL Configuration**에서
**Site URL**을 `http://localhost:3000`으로 설정하고, **Redirect URLs**에
`http://localhost:3000/auth/callback`을 추가합니다. 다른 PC도 각각 같은 주소로
앱을 실행한다면 이 설정을 함께 사용합니다. 배포 후에는 배포 주소의
`https://edu-dashboard-rho.vercel.app/auth/callback`도 Redirect URLs에
추가합니다. Vercel의 `NEXT_PUBLIC_SITE_URL`은 이 배포 주소로 설정했습니다.

이미 초대 링크를 눌렀는데 비밀번호 설정 화면이 나오지 않았다면, 최신 코드를 받은
뒤 로그인 화면 아래의 **비밀번호 설정 메일 받기**에서 초대받은 이메일을 입력합니다.
메일의 링크는 앱을 실행 중인 PC에서 엽니다.

## 폴더 구조

팀 공통 화면(홈, 설정)과 파트별 화면을 나눠 둡니다. 파트별 코드는 해당 파트 폴더 밖으로 나오지 않게 합니다.

```
src/
  app/
    (dashboard)/            로그인 후 화면 (공통 머리글·왼쪽 메뉴)
      page.tsx              홈 — 팀 공통 달력·간트 차트
      calendar-actions.ts   팀 일정(외부 일정) 저장·삭제
      settings/             설정 — 사용자 관리 (관리자)
      training/             교육 파트  → /training/...
        schedule/           연간 일정, 엑셀 일괄 업로드
        programs/           교육 등록·수정
        tasks/ details/ trainees/ vendors/
      recruiting/           채용 파트  → /recruiting   (준비 중)
      compensation/         보상 파트  → /compensation (준비 중)
      labor/                노무 파트  → /labor        (준비 중)
    login/  auth/           로그인, 초대 링크 처리, 비밀번호 설정
  components/
    ui/                     shadcn/ui
    home/                   홈 달력·간트 차트·일정 창
    app-sidebar.tsx         왼쪽 메뉴 — lib/parts.ts 를 따라 파트별로 묶어 표시
  lib/
    parts.ts                파트 목록(이름·아이콘·주소·메뉴·사용 여부) — 메뉴와 머리글의 기준
    calendar-utils.ts       달력 날짜 계산(공통)
    training/               교육 파트 데이터 처리 (교육과정·차수·연간 일정·엑셀·회고·홈 달력 조회)
    supabase/  auth.ts      Supabase 연결, 로그인 사용자
  proxy.ts                  로그인하지 않은 접속을 로그인 화면으로 보냄
supabase/sql/               DB 생성·변경 SQL (번호 순서대로 실행)
```

예전 주소(`/schedule`, `/tasks`, `/trainings`, `/trainees`, `/vendors`)는 `next.config.ts`에서 새 주소로 자동 연결됩니다.

### 새 파트 화면을 만들 때

1. `src/lib/parts.ts`에서 해당 파트의 `status`를 `"active"`로 바꾸고 `menu`에 화면을 추가합니다. 왼쪽 메뉴와 머리글은 자동으로 바뀝니다.
2. 화면은 `src/app/(dashboard)/<파트 주소>/` 아래에, 데이터 처리는 `src/lib/<파트 주소>/` 아래에 둡니다. 다른 파트 폴더의 코드를 직접 가져다 쓰지 않습니다. 여러 파트가 함께 쓰는 것은 `src/lib/` 또는 `src/components/` 바로 아래에 둡니다.
3. DB 테이블 이름은 파트 접두어를 붙입니다: 채용 `recruiting_`, 보상 `compensation_`, 노무 `labor_` (예: `recruiting_openings`). 교육 파트의 기존 테이블(`programs`, `sessions` 등)은 이름을 그대로 둡니다. 사용자(`users`)와 팀 일정(`calendar_events`)은 팀 공통입니다.
4. 새 SQL 파일은 `supabase/sql/`에 다음 번호로 추가하고, 이 문서의 '데이터베이스 준비' 목록에 적습니다. 여러 번 실행해도 안전하게 작성하고, 화면은 SQL이 아직 실행되지 않았을 때도 오류 대신 안내를 보여 주게 합니다.
5. 홈 달력에 파트 일정을 보이게 하려면 `src/lib/<파트>/`에 기간별 일정 조회 함수를 만들고 홈(`app/(dashboard)/page.tsx`)에서 함께 불러옵니다.

## 보안 원칙

- 교육생 정보는 사번과 이름만 저장합니다.
- 모든 테이블에 RLS가 켜져 있어 로그인한 사용자만 읽고 쓸 수 있고, 삭제는 관리자만 할 수 있습니다.
- 회원가입 버튼은 없으며, 관리자가 초대한 사람만 로그인할 수 있습니다.
- API 키 등 비밀값은 코드에 넣지 않고 `.env.local`(배포 시 Vercel 환경변수)로 관리합니다.
