# 사이트 비번 중계 서버 (Cloudflare Worker)

러프 툴(webtoon)과 planning 사이트에서 **비번 하나로 Claude·NovelAI를 키 없이** 쓰게 해 주는 작은 서버입니다.

- API 키는 Cloudflare에 **비밀값(Secret)** 으로만 둡니다. 저장소, 사이트 코드, 방문자 브라우저 어디에도 키가 없습니다.
- 비번이 맞으면 서명한 출입증(30일)을 줍니다. 이후 요청은 출입증만 붙여 오고, 이 서버가 키를 붙여 Anthropic·NovelAI로 전달합니다.
- 정해 둔 사이트(`360-degree-parallax.github.io`)·경로·모델(`claude-opus-5-5`)만 전달합니다. `max_tokens` 상한은 64000입니다.
- 비번을 바꾸면 지금까지 나간 출입증이 모두 무효가 됩니다.

## 1. 배포 (둘 중 하나)

### 대시보드로 (터미널 없이)
1. Cloudflare 대시보드 → **Workers & Pages** → **Create** → **Create Worker**(Hello World 템플릿).
2. 이름을 `parallax-api`로 정하고 **Deploy**.
3. **Edit code**를 열어 기본 코드를 모두 지운 뒤, 이 폴더의 `worker.js` 내용을 통째로 붙여 넣고 **Deploy**.
4. 주소를 적어 둡니다. 예: `https://parallax-api.내이름.workers.dev`

### 터미널로
```bash
cd worker
npx wrangler login
npx wrangler deploy        # 주소가 출력됨
```
이렇게 배포하면 `wrangler.toml`에 있는 비번 시도 제한(IP마다 1분 5번)도 함께 켜집니다. 대시보드로 배포하면 시도 제한은 서버 메모리 안에서만 동작합니다. 그래서 비번은 길게(단어 4개 이상) 정하세요.

## 2. 비밀값 넣기 (본인만)

값은 **직접** 넣습니다. 채팅이나 저장소에 적지 마세요.

| 이름 | 값 |
|---|---|
| `SITE_PASSWORD` | 사이트 비번. 길게, 예: 단어 4개 이상 |
| `TOKEN_SECRET` | 아무 긴 글 32자 이상(출입증 서명용). 바꾸면 모든 출입증 무효 |
| `ANTHROPIC_API_KEY` | Claude API 키 `sk-ant-…`. 비우면 Claude 중계 꺼짐 |
| `NOVELAI_TOKEN` | NovelAI 영구 API 토큰 `pst-…`. 비우면 NovelAI 중계 꺼짐 |

- **대시보드**: Worker → **Settings** → **Variables and Secrets** → **Add** → 종류 **Secret** → 이름·값 → **Deploy**.
- **터미널**: `npx wrangler secret put SITE_PASSWORD`처럼 한 줄씩 실행하고, 묻는 칸에 값을 붙여 넣습니다(화면에 안 보임).
- `TOKEN_SECRET` 만들기: `openssl rand -base64 36`, 또는 비밀번호 관리자의 무작위 생성.

## 3. 사이트에 주소 연결

`rough/pass.js`와 planning의 `site/pass.js` 맨 위 `const PROXY = '';`에 배포 주소를 넣습니다. 예: `const PROXY = 'https://parallax-api.내이름.workers.dev';`. 이 주소는 비밀이 아닙니다.
주소를 알려 주시면 두 저장소에 넣어 드립니다. 넣고 나면 GitHub Pages에 배포된 뒤부터 첫 접속에 비번 창이 뜹니다.

## 4. 꼭 해 둘 것

- **Anthropic 콘솔 → Limits에서 월 사용 한도**를 겁니다. 비번을 아는 사람은 누구나 이 키로 Claude를 씁니다.
- **NovelAI**: 공식 공개 API가 아니라 NovelAI 웹사이트가 쓰는 주소를 부릅니다. 한 계정을 여러 사람이 쓰면 NovelAI 약관(계정 공유)에 걸릴 수 있습니다. 본인이나 아주 소수만 쓰세요. 걱정되면 `NOVELAI_TOKEN`을 비워 두면 됩니다(각자 자기 토큰).
- 비번이 새면 Cloudflare에서 `SITE_PASSWORD`를 바꿉니다. 그러면 기존 출입증이 모두 바로 무효가 됩니다.

## 선택 설정 (Variables, 비밀 아님)

| 이름 | 기본 | 설명 |
|---|---|---|
| `ALLOWED_ORIGINS` | `https://360-degree-parallax.github.io,http://localhost:8000,http://127.0.0.1:8000` | 요청을 받을 사이트 주소(쉼표) |
| `ALLOWED_MODELS` | `claude-opus-5-5` | 전달할 Claude 모델(쉼표) |
| `MAX_TOKENS` | `64000` | `max_tokens` 상한 |
| `PASS_DAYS` | `30` | 출입증 유효 일수(1~365) |

## 사이트도 같이 내주기 + 잠금 (§209)

이 Worker가 러프 툴 사이트(페이지·연출 DB·컷 그림)도 내줍니다. 주소: `https://parallax-api.66everlast99.workers.dev/rough/`

- `npx wrangler deploy`(또는 Cloudflare 자동 배포)가 먼저 `tools/build_site.sh`를 돌려 사이트 파일을 `_site/`에 모으고 함께 올립니다.
- **잠금은 Cloudflare Access**로 겁니다. 배포 전에 먼저 켜 두세요. 안 켜면 주소를 아는 누구나 DB를 받을 수 있습니다.
  1. 대시보드 → Workers & Pages → `parallax-api` → **Settings** → **Domains & Routes** → `workers.dev` 줄의 **Cloudflare Access** 켜기.
  2. 만들어진 Access 앱(Zero Trust → Access → Applications)의 정책에 허락할 이메일을 넣습니다. 로그인은 메일로 받은 코드.
  3. 미리보기 주소(Preview URLs)도 같은 방법으로 켜거나, 미리보기를 끕니다.
- Access를 켜면 planning(github.io)·로컬(`serve.py`)에서 이 중계를 부르는 것은 로그인 쿠키가 없어 막힙니다. 그쪽은 각자 API 키를 씁니다.
- 무료 요금제는 정적 파일 20,000개까지라, 효과음 그림은 배포 때 묶음 파일로 합칩니다(`tools/pack_sfx.py`).

## 시험

```bash
node worker/test.mjs   # 서버 단위 시험(가짜 Anthropic·NovelAI)
node worker/e2e.mjs    # 러프 툴을 브라우저로 열어 비번 → Claude·NovelAI 흐름(Playwright)
node worker/e2e-cors.mjs  # 중계 서버를 다른 출처로 띄워 브라우저 CORS 검사까지(Claude 스트리밍·NovelAI)
```

## 구조

```
브라우저(사이트)                중계 서버(Worker)                      Anthropic / NovelAI
POST /login {password}    →   비번 확인 → 출입증(서명·만료)
x-site-pass: 출입증       →   출입증 확인 · 사이트·경로·모델 검사
  /anthropic/v1/...           x-api-key: (비밀값) 붙여서         →   api.anthropic.com
  /nai/ai/generate-image      Authorization: (비밀값) 붙여서     →   image.novelai.net
```
