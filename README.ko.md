<p align="center"><img src="icons/icon128.png" width="96" alt="클립"></p>

<h1 align="center">클립 — 링크 보관함</h1>

<p align="center">
  웹 페이지와 유튜브 영상을 저장하고, 금방 다시 찾고, 깔끔하게 정리하는 크롬 확장 프로그램입니다.<br>
  광고·추적·계정이 없고, 보관함은 내 브라우저에만 남습니다.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/acelojhpglmjjlpiepbmoenjdjnebemj"><b>Chrome 웹 스토어</b></a> · <a href="README.md">English</a> · <b>한국어</b> · <a href="PRIVACY.md#한국어">개인정보처리방침</a> · <a href="https://ko-fi.com/douglasshin">Ko-fi로 후원하기</a>
</p>

---

<p align="center"><a href="https://douglasshin.github.io/clip/ko.html"><img src="docs/video/intro-ko.png" width="760" alt="36초 소개 영상 보기"></a><br><a href="https://douglasshin.github.io/clip/ko.html">▶ 36초 소개 영상 보기</a></p>

<p align="center"><img src="docs/screenshots/ko/2_dashboard.png" width="760" alt="대시보드"></p>

## 기능

- **아이콘 한 번에 대시보드**: 클립 아이콘을 누르면 작은 대시보드가 열립니다. 열기만 해서는 저장되지 않아요. **이 페이지 저장**, 검색, 최근 저장 5개로 바로 가기를 할 수 있습니다.
- **바로 저장 단축키**: `Alt+C`로 지금 페이지를 바로 저장하고, `Alt+Z`로 60초 안에 취소합니다. 보관함에서는 `/`를 누르면 검색창으로 갑니다.
- **제목과 썸네일 자동 채움**: 직접 고친 제목은 덮어쓰지 않습니다.
- **원하는 방식으로 정리**: 태그, 폴더, 메모, 즐겨찾기, 카드/목록 보기, 기간·태그·종류 필터.
- **펼쳐보기**: 자주 가는 사이트 최대 6개 고정, 최근 웹사이트·영상, 안 읽은 링크 다시 보기.
- **Welcome 튜토리얼**: 처음 설치하면 4단계 사용법이 나옵니다. 설정(보관함 맨 위 톱니)에서 언제든 다시 볼 수 있어요.
- **라이트 / 다크 / 시스템 테마**, 한국어·영어·일본어·중국어(간체·번체) 화면(브라우저 언어를 따라감).
- **백업**: JSON 파일로 내보내기·가져오기. 가져오기 전마다 복원 지점을 최대 3개까지 남깁니다.

<table>
  <tr>
    <td><img src="docs/screenshots/ko/0_home.png" alt="펼쳐보기"></td>
    <td><img src="docs/screenshots/ko/1_library.png" alt="보관함"></td>
  </tr>
</table>

## 설치

**[Chrome 웹 스토어](https://chromewebstore.google.com/detail/acelojhpglmjjlpiepbmoenjdjnebemj)**에서 설치하세요. 스토어로 설치하면 자동으로 업데이트됩니다.

직접 설치하려면:

1. 이 저장소를 받아(**Code → Download ZIP**) 압축을 풉니다.
2. 크롬 주소창에 `chrome://extensions`를 엽니다.
3. 오른쪽 위 **개발자 모드**를 켭니다.
4. **압축해제된 확장 프로그램을 로드**를 누르고 `manifest.json`이 있는 폴더를 고릅니다.

직접 설치한 판은 자동으로 업데이트되지 않습니다. 새 버전으로 폴더를 바꾼 뒤 확장 카드의 새로고침(↻)을 누르세요.
확장을 삭제하면 저장한 링크도 지워질 수 있으니, **먼저 설정에서 내보내기로 백업**하세요.

## 개인정보

모든 데이터는 이 브라우저(`chrome.storage.local`)에만 저장됩니다. 클립 서버, 계정, 사용 분석, 광고가 없습니다.
다른 사이트에 접속하는 건 저장한 링크의 제목과 썸네일을 가져올 때뿐입니다. 자세한 내용은 [개인정보처리방침](PRIVACY.md#한국어)을 보세요.

## 후원

클립은 무료입니다. 도움이 됐다면 **[Ko-fi](https://ko-fi.com/douglasshin)**에서 응원해주세요 ☕
클립 안의 후원 링크는 누를 때만 새 탭으로 Ko-fi를 열고, 후원 여부와 관계없이 모든 기능이 똑같이 동작합니다.

## 출처와 라이선스

- 글꼴: Hahmlet, IBM Plex Sans KR, IBM Plex Mono — SIL Open Font License (`fonts/OFL.txt`)
- 아이콘: Lucide — `LUCIDE-LICENSE.txt`
- 클립 자체 코드: 모든 권리 보유. 코드 보기와 개인 사용은 자유입니다.
