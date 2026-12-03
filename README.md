# 교육 대시보드

인사지원팀 교육 담당자들이 함께 접속해 연간 교육 일정, 담당자별 업무 진행, 교육생 이수 현황을 한 화면에서 관리하는 웹 대시보드입니다.
기획 내용은 [PRD.md](PRD.md)를 참고하세요.

## 기술 스택

| 구분 | 사용 기술 |
| --- | --- |
| 화면 | Next.js 16 (App Router), Tailwind CSS, shadcn/ui |
| DB·로그인·파일 | Supabase |
| 배포 | Vercel (예정) |

## 진행 현황

| 단계 | 내용 | 상태 |
| --- | --- | --- |
| 0 | 프로젝트 뼈대, 왼쪽 메뉴 7개 | 완료 |
| 1 | 데이터베이스 테이블·RLS·초기 데이터 | 완료 |
| 2 | 로그인·권한 (초대 방식, 관리자/담당자) | 완료 |
| 3 | 교육과정·차수와 연간 일정 | 진행 중 (연간 일정·전년도 복사·교육 등록/수정 완료, 엑셀 업로드 예정) |
| 4 | 체크리스트와 업무 보드 | 예정 |
| 5 | 교육생 관리 | 예정 |
| 6 | 홈 화면 | 예정 |
| 7 | 예산·정산, 업체, 자료실 | 예정 |
| 8 | 배포 | 예정 |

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

그 다음 담당자는 앱의 **설정 > 사용자 관리**에서 관리자가 이메일로 초대합니다.
Supabase 기본 메일은 프로젝트 전체에서 시간당 2통까지만 발송됩니다. 한도에 걸리면
같은 화면에서 **초대 링크 만들기**를 눌러 나온 링크를 초대받을 사람에게 직접
전달할 수 있습니다. 이 링크는 로그인에 쓰이는 일회성 링크이므로 해당 사람에게만
전달합니다. 여러 사람에게 메일로 초대하려면 Supabase에 별도 SMTP를 설정합니다.

초대 메일을 보내기 전에 Supabase **Authentication > URL Configuration**에서
**Site URL**을 `http://localhost:3000`으로 설정하고, **Redirect URLs**에
`http://localhost:3000/auth/callback`을 추가합니다. 다른 PC도 각각 같은 주소로
앱을 실행한다면 이 설정을 함께 사용합니다. 배포 후에는 배포 주소의
`/auth/callback`도 Redirect URLs에 추가하고 `NEXT_PUBLIC_SITE_URL`을 배포
주소로 바꿉니다.

이미 초대 링크를 눌렀는데 비밀번호 설정 화면이 나오지 않았다면, 최신 코드를 받은
뒤 로그인 화면 아래의 **비밀번호 설정 메일 받기**에서 초대받은 이메일을 입력합니다.
메일의 링크는 앱을 실행 중인 PC에서 엽니다.

## 폴더 구조

```
src/
  app/
    (dashboard)/   로그인 후 화면 (홈, 연간 일정, 업무 보드, 교육 상세, 교육생 이력, 업체·강사, 설정)
    login/         로그인 화면
    auth/          초대 링크 처리, 비밀번호 설정
  components/      공통 컴포넌트 (ui/ 는 shadcn/ui)
  lib/supabase/    Supabase 연결 (브라우저용, 서버용, 관리자용)
  proxy.ts         로그인하지 않은 접속을 로그인 화면으로 보냄
supabase/sql/      DB 생성·초기 데이터 SQL
```

## 보안 원칙

- 교육생 정보는 사번과 이름만 저장합니다.
- 모든 테이블에 RLS가 켜져 있어 로그인한 사용자만 읽고 쓸 수 있고, 삭제는 관리자만 할 수 있습니다.
- 회원가입 버튼은 없으며, 관리자가 초대한 사람만 로그인할 수 있습니다.
- API 키 등 비밀값은 코드에 넣지 않고 `.env.local`(배포 시 Vercel 환경변수)로 관리합니다.
