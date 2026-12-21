# Clip — Privacy Policy / 개인정보처리방침

[English](#english) · [한국어](#한국어)

## English

- Applies to: the Chrome extension "Clip — Link Library" v1.33.0 and later
- Effective date: December 21, 2026
- Contact: https://ko-fi.com/douglasshin

### Summary

Clip stores everything in your browser. There is no Clip server, no account, no analytics, and no advertising. Clip connects to other sites only to fetch the title and thumbnail of links you've saved, and opens the Ko-fi website (ko-fi.com) only if you click the support link.

### 1. What we collect

Nothing. The developer of Clip does not collect, receive, or store your personal information. Your saved links, titles, notes, tags, and folders are never sent to the developer. Clip has no user accounts, contains no analytics or tracking code, shows no ads, and does not use remotely hosted code.

### 2. Where your data is stored

Your saved links, titles, notes, tags, folders, trash items, and restore points (the 3 most recent) are stored only in this browser's extension storage (`chrome.storage.local`). Information used to undo a just-saved item is kept briefly in the browser's session storage and cleared when the browser closes. Display settings such as theme and view mode, and whether you've finished the welcome tour, are also stored only in this browser. Clip does not sync your data across devices.

### 3. When Clip connects to other sites

To fill in the title and thumbnail of a saved link, Clip makes these requests:

- **Fetching titles and thumbnails.** Clip requests the public page of the link you saved, or YouTube's oEmbed service for YouTube links. These requests are sent without cookies or login credentials. As with any web request, the site receives the page address (URL) and network information such as your IP address. Clip only reads the title and image information from the response and never runs it as code.
- **Showing thumbnails and site icons.** Thumbnails are loaded from the linked site or from YouTube's image server (`i.ytimg.com`). Site icons are loaded from Google's favicon service (`www.google.com/s2/favicons`), which receives the site's host name. These work like ordinary image loads in your browser, so depending on your browser settings, cookies for that site may be sent with them.

Opening the toolbar dashboard does not request site icons from outside services. For pages that require a login or provide no information, Clip keeps only the URL and any title it already has. Clip does not change or get around site access restrictions you've set in Chrome.

### 4. The support link (Ko-fi)

Clip includes an optional "Support on Ko-fi" link for anyone who wants to support development. Nothing is sent to Ko-fi unless you click the link. When you do, your browser opens the Ko-fi website (ko-fi.com) in a new tab, and anything you do there, including payments, is handled by Ko-fi under its own privacy policy. Clip does not receive your payment details or share your library with Ko-fi. Supporting is entirely optional and does not change how Clip works.

### 5. Permissions

- **Access to all HTTP/HTTPS sites (`*://*/*`)**: Only to fetch the public title, preview image, and YouTube oEmbed information of links you've saved
- **`activeTab`**: To save the URL and title of the current tab when you choose "Save this page" in the dashboard or press Alt+C
- **`tabs`**: To read the URL and title of the active tab in the dashboard and library, and to open a link or the library in a new tab from the dashboard
- **`storage`**: To store your links, restore points, undo information, and the welcome-tour status in this browser
- **`alarms`**: To fill in missing titles and thumbnails once a minute
- **`contextMenus`**: To add "Open Library" and "Enter a URL…" to the icon's right-click menu

### 6. Sharing and selling data

Because Clip collects no user data, it does not sell, transfer, or share user data with anyone, does not use data for advertising, and does not use it to determine creditworthiness or for lending.

### 7. Deleting and backing up your data

- Move items to the trash from the `…` menu. Items in the trash are deleted automatically after 7 days.
- Uninstalling Clip may delete the data stored in this browser. The developer has no copy, so deleted data can't be recovered by the developer.
- To keep your data, export a JSON file from Settings before uninstalling. You're responsible for the exported file.

### 8. Changes and contact

If this policy changes, the new version will be posted here with a new effective date. Questions: https://ko-fi.com/douglasshin

---

## 한국어

- 대상: 크롬 확장 프로그램 "클립 — 링크 보관함" v1.33.0 이후
- 시행일: 2026년 12월 21일
- 문의: https://ko-fi.com/douglasshin

### 요약

클립의 데이터는 모두 이 브라우저 안에만 저장됩니다. 클립 서버, 계정, 사용 분석, 광고는 없습니다. 클립이 다른 사이트에 접속하는 것은 저장한 링크의 제목과 썸네일을 가져올 때뿐이고, Ko-fi 사이트(ko-fi.com)는 이용자가 후원 링크를 누를 때만 열립니다.

### 1. 수집하는 정보

없습니다. 클립 개발자는 이용자의 개인정보를 수집하거나 받거나 보관하지 않습니다. 저장한 링크·제목·메모·태그·폴더는 개발자에게 보내지 않습니다. 회원 계정이 없고, 사용 분석·추적 코드와 광고가 없으며, 원격으로 실행되는 코드도 없습니다.

### 2. 데이터 저장 위치

저장한 링크, 제목, 메모, 태그, 폴더, 휴지통 항목, 복원 지점(최근 3개)은 이 브라우저의 확장 저장소(`chrome.storage.local`)에만 저장됩니다. 방금 저장한 항목을 취소하기 위한 정보는 브라우저 세션 저장소에 잠시 보관되며 브라우저를 닫으면 지워집니다. 테마·보기 방식 같은 화면 설정과 사용법을 끝까지 봤는지 여부도 이 브라우저에만 저장됩니다. 기기 간 자동 동기화는 하지 않습니다.

### 3. 클립이 다른 사이트에 접속하는 경우

저장한 링크의 제목과 썸네일을 채우기 위해 다음 요청을 보냅니다.

- **제목·썸네일 정보 가져오기:** 저장한 링크의 공개 페이지에, 유튜브 링크는 YouTube oEmbed에 요청합니다. 이 요청에는 쿠키나 로그인 정보를 보내지 않습니다. 다만 일반적인 웹 접속과 마찬가지로 요청을 받는 사이트에는 페이지 주소(URL)와 네트워크 정보(예: IP 주소)가 전달됩니다. 받은 내용은 제목·이미지 정보를 읽는 데만 쓰고 실행하지 않습니다.
- **썸네일·사이트 아이콘 표시:** 썸네일은 해당 사이트나 YouTube 이미지 서버(`i.ytimg.com`)에서 불러옵니다. 사이트 아이콘은 Google 파비콘 서비스(`www.google.com/s2/favicons`)에서 불러오며, 이때 사이트 주소(호스트명)가 Google에 전달됩니다. 이 요청은 브라우저의 일반 이미지 불러오기와 같아서, 브라우저 설정에 따라 해당 사이트의 쿠키가 함께 전송될 수 있습니다.

툴바 대시보드를 여는 것만으로는 외부 서비스에 사이트 아이콘을 요청하지 않습니다. 로그인이 필요하거나 정보를 주지 않는 페이지는 주소와 이미 확보한 제목만 남깁니다. 이용자가 Chrome에서 정한 사이트 접근 제한은 바꾸거나 우회하지 않습니다.

### 4. 후원 링크 (Ko-fi)

클립에는 개발을 응원하고 싶은 분을 위한 **Ko-fi로 후원하기** 링크가 있습니다. 링크를 누르기 전에는 Ko-fi에 아무것도 보내지 않습니다. 링크를 누르면 브라우저가 새 탭에서 Ko-fi 사이트(ko-fi.com)를 열고, 그곳에서 하는 결제 등은 Ko-fi가 자체 개인정보처리방침에 따라 처리합니다. 클립은 결제 정보를 받지 않으며 보관함 데이터를 Ko-fi와 공유하지 않습니다. 후원은 선택이며, 후원 여부와 관계없이 클립은 똑같이 동작합니다.

### 5. 권한별 사용 이유

- **모든 HTTP·HTTPS 사이트 접근 (`*://*/*`)**: 저장한 링크의 공개 제목·대표 이미지와 YouTube oEmbed 정보를 자동으로 가져오는 데만 사용
- **`activeTab`**: 대시보드의 "이 페이지 저장"이나 Alt+C를 눌렀을 때 지금 보고 있는 탭의 주소와 제목을 저장
- **`tabs`**: 대시보드와 보관함에서 활성 탭의 주소와 제목을 읽고, 대시보드에서 고른 링크나 보관함을 새 탭으로 열 때 사용
- **`storage`**: 링크 데이터, 복원 지점, 방금 저장 취소 정보, 사용법 완료 여부를 이 브라우저에 저장
- **`alarms`**: 1분마다 제목·썸네일이 빠진 항목을 보충
- **`contextMenus`**: 아이콘 우클릭 메뉴(보관함 열기, 주소 직접 입력)

### 6. 제3자 제공·판매

클립은 이용자 데이터를 수집하지 않으므로, 이용자 데이터를 누구에게도 판매·제공·공유하지 않고 광고나 신용 평가·대출 목적으로 쓰지 않습니다.

### 7. 데이터 삭제와 백업

- 항목은 `…` 메뉴에서 휴지통으로 옮길 수 있고, 휴지통 항목은 7일 후 자동으로 삭제됩니다.
- 확장 프로그램을 삭제하면 이 브라우저에 저장된 클립 데이터도 함께 지워질 수 있습니다. 개발자에게 사본이 없으므로 삭제된 데이터는 개발자가 복구해 드릴 수 없습니다.
- 데이터를 보관하려면 삭제 전에 설정에서 JSON 파일로 **내보내기**를 해 두세요. 내보낸 파일은 이용자가 직접 관리합니다.

### 8. 변경과 문의

이 방침이 바뀌면 이 페이지에 새 시행일과 함께 게시합니다. 문의: https://ko-fi.com/douglasshin
