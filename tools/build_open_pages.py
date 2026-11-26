#!/usr/bin/env python3
"""아무 파일 열기 (tools/open/) 페이지 만들기.
index.html 과 확장자별 「OOO 파일 여는 법」 페이지(tools/open/<ext>/index.html)를 같은 틀로 찍는다.
고칠 때: 이 파일을 고치고 `python3 tools/build_open_pages.py` 다시 실행.
무료/유료 나누기는 tools/open/app.js 의 CONFIG.mode 한 줄 (화면 글도 거기에 맞춰 자동으로 바뀜).
"""
import html, json, os, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent / 'open'
SITE = 'https://ledeuxions.com'
V = '1'
# 무료/유료 방식은 app.js 의 CONFIG.mode 를 그대로 따른다 (글도 맞춰 바뀜)
MODE = re.search(r"mode:\s*'(\w+)'", (ROOT / 'app.js').read_text(encoding='utf-8')).group(1)
HALF = MODE == 'half'

# (확장자, 한국어 이름, 영어 이름, 무엇인가, 왜 안 열리나, 다른 무료 방법, 영어 설명)
EXT = [
    ('hwp', '한글 문서', 'Hangul (HWP) document',
     '한글과컴퓨터의 「한글」로 만든 문서입니다. 관공서·학교 공문, 지원사업 서류가 대부분 이 형식으로 옵니다.',
     '윈도·맥에 「한글」이 없으면 열리지 않고, 휴대폰에서는 앱을 따로 깔아야 합니다.',
     '한컴의 무료 「한컴오피스 뷰어」, 네이버 웨일 브라우저의 한글 보기',
     'HWP is the word-processor format used across Korean government and schools.'),
    ('hwpx', '한글 문서(새 형식)', 'Hangul HWPX document',
     '한글 2014 이후의 새 저장 형식(XML 기반)입니다. 겉보기는 .hwp 와 같지만 속은 압축된 XML 묶음입니다.',
     '옛 한글 뷰어나 일부 휴대폰 앱은 .hwpx 를 모릅니다.',
     '한컴오피스 뷰어(최신판), 한글 2014 이상',
     'HWPX is the newer XML-based Hangul format.'),
    ('heic', '아이폰 사진', 'iPhone photo (HEIC)',
     '아이폰·아이패드가 사진을 찍을 때 쓰는 고효율 그림 형식입니다. JPG보다 용량이 절반쯤 작습니다.',
     '윈도는 「HEVC 확장」(유료)이 없으면 못 보고, 많은 사이트가 HEIC 업로드를 받지 않습니다.',
     '아이폰 「설정 › 카메라 › 포맷 › 높은 호환성」으로 바꾸면 처음부터 JPG로 저장됩니다',
     'HEIC is the photo format iPhones use. Windows needs a paid extension to view it.'),
    ('eml', '메일 파일', 'Email file (EML)',
     '메일 한 통을 통째로 저장한 파일입니다. 본문과 첨부파일이 한 파일 안에 들어 있습니다.',
     '아웃룩·메일 앱이 없으면 그냥 글자 덩어리로 보이고, 첨부파일을 꺼낼 수 없습니다.',
     '썬더버드(Thunderbird) 메일',
     'An EML file is a saved email with its attachments inside.'),
    ('msg', '아웃룩 메일', 'Outlook message (MSG)',
     'MS 아웃룩에서 메일을 끌어 저장하면 생기는 파일입니다.',
     '아웃룩이 없는 컴퓨터·맥·휴대폰에서는 열리지 않습니다.',
     '아웃룩, 썬더버드(플러그인 필요)',
     'MSG is an Outlook-saved email. It does not open without Outlook.'),
    ('alz', '알집 압축', 'ALZip archive (ALZ)',
     '이스트소프트 「알집」의 옛 압축 형식입니다. 한국에서만 쓰여 해외 프로그램은 거의 모릅니다.',
     '윈도 기본 압축 풀기, 맥, 7-Zip 은 .alz 를 열지 못합니다.',
     '반디집(무료), 알집',
     'ALZ is a Korean-only archive format from ALZip; Windows, macOS and 7-Zip cannot open it.'),
    ('egg', 'EGG 압축', 'EGG archive',
     '알집 8 이후의 압축 형식입니다. 한글 파일 이름이 깨지지 않는 게 장점이지만 한국에서만 쓰입니다.',
     '윈도·맥 기본 기능과 해외 압축 프로그램은 .egg 를 모릅니다.',
     '반디집(무료), 알집',
     'EGG is a Korean archive format from ALZip 8+.'),
    ('7z', '7-Zip 압축', '7-Zip archive',
     '압축률이 높은 7-Zip 형식입니다.',
     '윈도 11 최신판 이전과 맥 기본 기능으로는 풀리지 않습니다.',
     '7-Zip, 반디집, 맥은 The Unarchiver',
     '7Z is the high-ratio 7-Zip archive format.'),
    ('rar', 'RAR 압축', 'RAR archive',
     'WinRAR 압축 형식입니다. 여러 조각(part1, part2…)으로 나뉘어 오기도 합니다.',
     '윈도 11 최신판 이전과 맥 기본 기능으로는 풀리지 않습니다.',
     '반디집, 7-Zip, 맥은 The Unarchiver',
     'RAR is the WinRAR archive format.'),
    ('zip', 'ZIP 압축', 'ZIP archive',
     '가장 흔한 압축 형식입니다.',
     '휴대폰에서는 풀기 번거롭고, 한국 윈도에서 만든 ZIP 은 맥에서 이름이 깨지기도 합니다.',
     '윈도·맥 기본 기능, 반디집',
     'ZIP is the most common archive format. Korean file names are decoded correctly here.'),
    ('docx', '워드 문서', 'Word document (DOCX)',
     'MS 워드 2007 이후의 문서 형식입니다.',
     '워드가 없거나 휴대폰에서 바로 보고 싶을 때 막힙니다.',
     'LibreOffice Writer, 구글 문서, 워드 모바일',
     'DOCX is the Microsoft Word format.'),
    ('doc', '옛 워드 문서', 'Old Word document (DOC)',
     '워드 97~2003 시절의 문서 형식입니다.',
     '요즘 앱 중에는 옛 .doc 를 못 여는 것이 많습니다.',
     'LibreOffice Writer',
     'DOC is the old Word 97-2003 format. Text is shown here.'),
    ('xlsx', '엑셀 표', 'Excel spreadsheet (XLSX)',
     'MS 엑셀 2007 이후의 표 형식입니다.',
     '엑셀이 없거나 휴대폰에서 급히 볼 때 막힙니다.',
     'LibreOffice Calc, 구글 스프레드시트',
     'XLSX is the Microsoft Excel format.'),
    ('xls', '옛 엑셀 표', 'Old Excel spreadsheet (XLS)',
     '엑셀 97~2003 시절의 표 형식입니다. 은행·관공서 내려받기 파일이 아직 이 형식인 경우가 많습니다.',
     '새 앱이나 휴대폰에서 안 열리거나 글자가 깨집니다.',
     'LibreOffice Calc',
     'XLS is the old Excel 97-2003 format, still common for bank exports.'),
    ('pptx', '파워포인트', 'PowerPoint (PPTX)',
     'MS 파워포인트 2007 이후의 발표 자료 형식입니다.',
     '파워포인트가 없으면 열리지 않습니다.',
     'LibreOffice Impress, 구글 프레젠테이션',
     'PPTX is the PowerPoint format.'),
    ('pdf', 'PDF 문서', 'PDF document',
     '어디서나 똑같이 보이도록 만든 문서 형식입니다.',
     '보통은 잘 열리지만, 회사 PC처럼 프로그램 설치가 막힌 곳이나 한글 글꼴이 빠진 PDF 에서 막히기도 합니다.',
     '크롬·엣지 브라우저, 아크로뱃 리더',
     'PDF opens almost everywhere; this viewer also handles Korean CID fonts.'),
    ('epub', '전자책', 'E-book (EPUB)',
     '전자책 표준 형식입니다. 글자 크기에 따라 쪽이 흘러가는 책입니다.',
     '윈도·안드로이드 기본 앱으로는 열리지 않습니다. (DRM 걸린 책은 산 곳의 앱에서만 열립니다)',
     'Calibre, 맥은 「도서」 앱',
     'EPUB is the standard e-book format (DRM-free books only).'),
    ('smi', '자막(SMI)', 'Subtitle (SMI)',
     '한국에서 오래 쓰인 영화 자막 형식(SAMI)입니다. 대개 EUC-KR 글자로 저장돼 있습니다.',
     '요즘 플레이어·TV 는 .smi 를 모르거나 한글이 깨집니다. 여기서 SRT(UTF-8)로 바꿀 수 있습니다.',
     '팟플레이어, VLC',
     'SMI (SAMI) is the classic Korean subtitle format; convert it to UTF-8 SRT here.'),
    ('srt', '자막(SRT)', 'Subtitle (SRT)',
     '가장 흔한 자막 형식입니다.',
     '한글이 EUC-KR 로 저장된 SRT 는 TV·휴대폰에서 글자가 깨집니다.',
     'VLC, 팟플레이어',
     'SRT subtitles; EUC-KR files are decoded and can be re-saved as UTF-8.'),
    ('psd', '포토샵 파일', 'Photoshop file (PSD)',
     '어도비 포토샵 작업 파일입니다.',
     '포토샵이 없으면 열 수 없고, 디자이너가 보낸 시안을 확인하기 어렵습니다.',
     'Photopea(웹), GIMP',
     'PSD is the Adobe Photoshop working file.'),
    ('tiff', 'TIFF 그림', 'TIFF image',
     '스캔·인쇄·팩스에 쓰는 고화질 그림 형식입니다. 한 파일에 여러 쪽이 들어 있기도 합니다.',
     '브라우저와 휴대폰 대부분이 TIFF 를 못 보여 줍니다.',
     '윈도 「사진」, 맥 「미리보기」',
     'TIFF is a scan/print image format, sometimes multi-page.'),
    ('webp', 'WEBP 그림', 'WEBP image',
     '구글이 만든 웹용 그림 형식입니다. 인터넷에서 그림을 저장하면 자주 이 형식이 됩니다.',
     '옛 그림 프로그램·한글·오피스는 WEBP 를 못 넣습니다. 여기서 JPG·PNG 로 바꿀 수 있습니다.',
     '크롬·엣지 브라우저',
     'WEBP images saved from the web; convert to JPG/PNG here.'),
    ('avif', 'AVIF 그림', 'AVIF image',
     '최신 고효율 그림 형식입니다.',
     '옛 프로그램과 윈도 기본 사진 앱 일부는 AVIF 를 못 엽니다.',
     '크롬·엣지·사파리 최신판',
     'AVIF is a modern high-efficiency image format.'),
    ('odt', 'ODT 문서', 'OpenDocument text (ODT)',
     'LibreOffice·오픈오피스의 문서 형식입니다.',
     'MS 워드·한글에서는 잘 안 열리거나 모양이 깨집니다.',
     'LibreOffice Writer',
     'ODT is the LibreOffice/OpenOffice document format.'),
    ('rtf', 'RTF 문서', 'Rich Text (RTF)',
     '여러 문서 프로그램이 함께 쓰는 서식 있는 글 형식입니다.',
     '휴대폰에서는 대개 열리지 않습니다.',
     '워드패드, 맥 「텍스트 편집기」',
     'RTF is a simple cross-program rich-text format.'),
    ('vcf', '연락처 파일', 'Contacts (VCF)',
     '휴대폰 연락처를 내보낸 파일(vCard)입니다.',
     '컴퓨터에서는 열면 글자 덩어리로 보입니다. 여기서 표로 보고 엑셀용 CSV 로 바꿀 수 있습니다.',
     '구글 주소록 가져오기',
     'VCF (vCard) contact exports; view as a table and convert to CSV.'),
    ('ics', '일정 파일', 'Calendar (ICS)',
     '달력 일정을 담은 파일입니다. 초대장 메일에 자주 붙어 옵니다.',
     '달력 앱에 넣기 전에 무슨 일정인지 보기가 어렵습니다.',
     '구글 캘린더 가져오기',
     'ICS calendar files, often attached to invitations.'),
    ('csv', 'CSV 표', 'CSV table',
     '쉼표로 칸을 나눈 표 파일입니다.',
     '엑셀에서 열면 한글이 깨지는 일이 잦습니다(EUC-KR/UTF-8 차이). 여기서는 자동으로 맞춰 보여 줍니다.',
     'LibreOffice Calc (인코딩 선택)',
     'CSV tables; Korean encodings (EUC-KR/UTF-8) are detected automatically.'),
    ('mkv', 'MKV 영상', 'MKV video',
     '여러 음성·자막을 함께 담는 영상 형식입니다.',
     '휴대폰·윈도 기본 플레이어에서 안 틀리는 경우가 있습니다.',
     'VLC, 팟플레이어',
     'MKV video; plays here when the browser supports its codec.'),
    ('ttf', '글꼴 파일', 'Font file (TTF/OTF)',
     '컴퓨터 글꼴 파일입니다.',
     '설치하기 전에 어떤 모양인지, 상업용 사용이 되는지 보기 어렵습니다.',
     '윈도 「글꼴 미리 보기」, 맥 「서체 관리자」',
     'TTF/OTF fonts: preview Korean and Latin glyphs before installing.'),
]

PLAN_FREE = ('<span data-en="The first half of any file (first half of pages / top half of a single page). Archive lists and email attachment lists are fully free.">어떤 파일이든 앞 절반 (여러 쪽은 앞쪽 절반, 한 쪽은 위쪽 절반). 압축파일 목록·메일 첨부 목록은 전부 무료.</span>' if HALF else
             '<span data-en="View every file in full, as much as you like.">모든 파일을 끝까지 마음껏 보기.</span>')
PLAN_PAID = ('<span data-en="Full view, print, save as PDF, converted downloads (JPG/PNG, CSV, SRT…). No watermark, no account.">전체 보기·인쇄·PDF로 저장·변환 저장(JPG/PNG·CSV·SRT…). 워터마크 없음, 가입 없음.</span>' if HALF else
             '<span data-en="Print, save as PDF, converted downloads (JPG/PNG, CSV, SRT…). No watermark, no account.">인쇄·PDF로 저장·변환 저장(JPG/PNG·CSV·SRT…). 워터마크 없음, 가입 없음.</span>')
FORMATS_KO_RAW = 'HWP·HWPX·DOCX·DOC·XLSX·XLS·CSV·PPTX·PDF·ODT·ODS·ODP·RTF·TXT·MD·JSON·XML·EML·MSG·HEIC·WEBP·AVIF·TIFF·BMP·SVG·PSD·EPUB·ZIP·7Z·RAR·ALZ·EGG·MP4·MOV·MKV·MP3·M4A·WAV·TTF·OTF·VCF·ICS·SRT·SMI'
FORMATS_KO = ' · '.join(FORMATS_KO_RAW.split('·'))

e = html.escape


def faq_items(ext=None):
    items = [
        ('파일이 서버로 올라가나요?', '아니요. 파일은 이 브라우저 안에서만 열립니다. 서버로 보내지 않으니 회사 문서·개인 서류도 안심하고 보세요. 인터넷을 끊고도 열립니다(처음 한 번 열어 둔 뒤).',
         'Is my file uploaded?', 'No. Files open inside your browser only and are never sent to a server. After the first visit it even works offline.'),
        ('무료로 어디까지 보이나요?', '앞 절반을 무료로 볼 수 있습니다(여러 쪽 문서는 앞쪽 절반, 한 쪽짜리는 위쪽 절반). 나머지 보기·인쇄·PDF로 저장·변환해서 내려받기는 하루 이용권($0.99)으로 24시간 동안 됩니다.',
         'What is free?', 'The first half is free (first half of pages, or top half of a single page). Full view, print, save as PDF and converted downloads need a $0.99 day pass for 24 hours.') if HALF else
        ('무료로 어디까지 보이나요?', '보기는 전부 무료입니다. 인쇄·PDF로 저장·변환해서 내려받기만 하루 이용권($0.99)으로 24시간 동안 됩니다.',
         'What is free?', 'Viewing is completely free. Print, save as PDF and converted downloads need a $0.99 day pass for 24 hours.'),
        ('가입해야 하나요?', '아니요. 가입 없이 바로 씁니다. 이용권도 메일로 받은 열쇠를 넣기만 하면 됩니다. PDF300 하루 이용권 열쇠도 그대로 쓸 수 있어요.',
         'Do I need an account?', 'No. Just paste the key from your purchase email. PDF300 day-pass keys work too.'),
        ('휴대폰에서도 되나요?', '네. 안드로이드·아이폰 브라우저에서 파일 고르기를 누르면 됩니다.',
         'Does it work on phones?', 'Yes, on Android and iPhone browsers.'),
    ]
    return items


def page(slug=None, info=None):
    is_index = slug is None
    if is_index:
        title = '아무 파일 열기 — HWP·HEIC·EML·ALZ·EGG… 설치·업로드 없이 바로 보기 | LeDeuxions'
        desc = '이상한 확장자 파일, 끌어다 놓으면 바로 보입니다. 한글(HWP)·아이폰 사진(HEIC)·메일(EML·MSG)·알집(ALZ·EGG)·워드·엑셀·PDF 등 40가지 넘게. 파일은 서버로 올라가지 않고 브라우저 안에서만 열립니다.'
        h1 = '아무 파일 열기'
        h1_en = 'Open Any File'
        lead = '이상한 확장자, 프로그램 없어도 괜찮아요. <b>여기에 끌어다 놓으면 바로 보여요.</b>'
        lead_en = 'Weird file extension? No program needed. <b>Drop it here and it just opens.</b>'
        canonical = f'{SITE}/tools/open/'
        depth = ''
    else:
        ext, ko, en, what, why, alt, en_desc = info
        title = f'{ext.upper()} 파일 여는 법 — {ko} 설치 없이 바로 보기 | 아무 파일 열기'
        desc = f'.{ext} ({ko}) 파일을 프로그램 설치 없이 브라우저에서 바로 엽니다. {what} 파일은 서버로 올라가지 않습니다.'
        h1 = f'.{ext.upper()} 파일 여는 법'
        h1_en = f'How to open .{ext.upper()} files'
        lead = f'{e(ko)} 파일, <b>여기에 끌어다 놓으면 바로 보여요.</b> 설치도 가입도 없어요.'
        lead_en = f'{e(en)}: <b>drop it here and it opens right away.</b> No install, no sign-up.'
        canonical = f'{SITE}/tools/open/{slug}/'
    faqs = faq_items()
    ld = [{
        '@context': 'https://schema.org', '@type': 'WebApplication', 'name': '아무 파일 열기 (Open Any File)',
        'url': canonical, 'applicationCategory': 'UtilitiesApplication', 'operatingSystem': 'Any', 'inLanguage': ['ko', 'en'],
        'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'USD'},
        'description': desc,
    }, {
        '@context': 'https://schema.org', '@type': 'FAQPage',
        'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a, *_ in (
            ([(f'.{info[0]} 파일은 무엇인가요?', info[3]), (f'.{info[0]} 파일이 왜 안 열리나요?', info[4]), (f'.{info[0]} 파일을 여는 다른 무료 방법은?', info[5])] if info else []) + [(q, a) for q, a, *_ in faqs])],
    }]

    chips = ''.join(f'<a href="/tools/open/{x[0]}/">.{x[0]}</a>' for x in EXT)

    ext_block = ''
    if info:
        ext, ko, en, what, why, alt, en_desc = info
        ext_block = f'''
      <h2 data-en="What is a .{ext} file?">.{ext} 파일은 무엇인가요?</h2>
      <p data-en="{e(en_desc)}">{e(what)}</p>
      <h2 data-en="Why won’t it open?">왜 안 열리나요?</h2>
      <p>{e(why)}</p>
      <h2 data-en="How to open it here">여기서 여는 법</h2>
      <ol data-en="&lt;li&gt;Drop the .{ext} file on the box above (or tap “Pick a file”).&lt;/li&gt;&lt;li&gt;It opens right away in your browser — nothing is uploaded.&lt;/li&gt;&lt;li&gt;{'The first half is free. A $0.99 day pass unlocks the rest, print and save-as-PDF' if HALF else 'Viewing is free. A $0.99 day pass unlocks print, save-as-PDF and downloads'} for 24 hours.&lt;/li&gt;">
        <li>위 상자에 .{ext} 파일을 끌어다 놓거나 「파일 고르기」를 누르세요.</li>
        <li>브라우저 안에서 바로 열립니다. 서버로 올라가지 않아요.</li>
        <li>{'앞 절반은 무료. 나머지·인쇄·PDF 저장은' if HALF else '보기는 무료. 인쇄·PDF 저장·변환 저장은'} 하루 이용권($0.99)으로 24시간.</li>
      </ol>
      <h2 data-en="Other free ways">다른 무료 방법</h2>
      <p>{e(alt)}</p>'''

    faq_html = ''.join(
        f'<details class="faq"><summary data-en="{e(qe)}">{e(q)}</summary><p data-en="{e(ae)}">{e(a)}</p></details>' for q, a, qe, ae in faqs)

    return f'''<!doctype html>
<html lang="ko" data-lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{canonical}">
<meta name="theme-color" content="#1F4E8C">
<meta property="og:title" content="{e(h1 if is_index else title.split(' | ')[0])}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{canonical}">
<meta property="og:type" content="website">
<meta property="og:image" content="{SITE}/tools/open/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="LeDeuxions">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="/tools/open/manifest.webmanifest">
<link rel="icon" href="/tools/open/icon-192.png">
<link rel="apple-touch-icon" href="/tools/open/icon-192.png">
<link rel="stylesheet" href="/tools/open/app.css?v={V}">
<link rel="modulepreload" href="/tools/open/app.js?v={V}">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body>
<div id="intro">
  <div class="wrap">
    <div class="top"><a class="home" href="/">LeDeuxions</a><span class="sep">/</span><a href="/tools/open/" data-en="Open Any File">아무 파일 열기</a><span class="grow"></span><button class="langbtn" type="button">English</button></div>
    <h1 data-en="{e(h1_en)}">{e(h1)}</h1>
    <p class="lead" data-en="{e(lead_en)}">{lead}</p>

    <p class="privacy"><span class="ic">🔒</span><span><b data-en="Your file never leaves this device.">파일은 기기 밖으로 절대 나가지 않아요.</b><span data-en="Everything opens inside this browser. Nothing is uploaded to any server — safe for work papers and personal documents.">서버로 올리지 않고 이 브라우저 안에서만 엽니다. 회사 문서·개인 서류도 안심하세요.</span></span></p>

    <label class="drop" id="drop" tabindex="0">
      <input type="file" id="file" hidden>
      <span class="big">📂</span>
      <b data-en="Drop any file here">아무 파일이나 여기에 끌어다 놓으세요</b>
      <span class="sub" data-en="HWP, HEIC, EML, ALZ, EGG, Word, Excel, PDF and 40+ more">한글·아이폰 사진·메일·알집·워드·엑셀·PDF 등 40가지 넘게</span><br>
      <span class="btn" data-en="Pick a file">파일 고르기</span>
    </label>
    <p class="status" id="status" role="status"></p>

    <section class="info">{ext_block}
      <h2 data-en="Free vs. day pass">무료와 하루 이용권</h2>
      <div class="plan">
        <div><b id="plan-free-t" data-en="Free">무료</b>{PLAN_FREE}</div>
        <div><b data-en="Day pass $0.99 · 24 h">하루 이용권 $0.99 · 24시간</b>{PLAN_PAID}</div>
      </div>
      <p><button class="btn ghost passbtn" type="button" data-en="I have a key / buy a pass">열쇠 넣기 · 이용권 사기</button> <span class="passstate"></span></p>
      <h2 data-en="Formats">열 수 있는 형식</h2>
      <p class="dim" style="font-size:.88rem">{FORMATS_KO}</p>
      <ul class="chips">{chips}</ul>
      <h2 data-en="FAQ">자주 묻는 것</h2>
      {faq_html}
    </section>
    <p class="fine">
      <span data-en="Files are processed only in your browser. No upload, no tracking of file contents.">파일은 브라우저 안에서만 처리되며 서버로 보내지 않습니다.</span><br>
      본 제품은 한컴의 HWP 문서 파일(.hwp) 공개 문서를 참고하여 개발하였습니다. 「한글」, 「HWP」, 「HWPX」는 주식회사 한글과컴퓨터의 등록 상표이며, 이 도구는 한글과컴퓨터와 관계가 없는 독립 도구입니다.<br>
      쓰인 오픈소스: rhwp (MIT) · pdf.js (Apache-2.0) · docx-preview (Apache-2.0) · JSZip (MIT) · SheetJS CE (Apache-2.0) · libarchive.js (MIT, libarchive BSD) · postal-mime (MIT-0) · msgreader (Apache-2.0) · UTIF.js (MIT) · ag-psd (MIT) · marked (MIT) · cfb (Apache-2.0) · seek-bzip (MIT) — <a href="/tools/open/lib/LICENSES.txt">라이선스 전문</a><br>
      © 2005–2026 LeDeuxions · <a href="/privacy/" data-en="Privacy">개인정보처리방침</a> · <a href="/tools/hwp/" data-en="HWP viewer">HWP 뷰어</a>
    </p>
  </div>
</div>

<div id="viewer">
  <div class="bar">
    <div class="bar-in">
      <button class="ib" id="back" aria-label="뒤로">←</button>
      <div class="fn"><span id="fname"></span><small><span id="ftype"></span><span id="modenote"></span></small></div>
      <button class="ib" id="zout" aria-label="축소">－</button>
      <button class="ib" id="zoomv" aria-label="원래 크기">100%</button>
      <button class="ib" id="zin" aria-label="확대">＋</button>
      <span id="actions"></span>
      <button class="btn" id="print" data-en="Print / PDF">인쇄·PDF</button>
    </div>
    <div class="privacy-mini"><span data-en="🔒 This file has not left your device">🔒 이 파일은 기기 밖으로 나가지 않았어요</span><span class="passstate"></span><span class="grow"></span><button class="langbtn" type="button">English</button></div>
  </div>
  <main id="out"></main>
</div>
<div id="busy" hidden><i></i><span></span></div>

<script type="module" src="/tools/open/app.js?v={V}"></script>
<script src="/count.js" defer></script>
</body>
</html>
'''


def main():
    (ROOT / 'index.html').write_text(page(), encoding='utf-8')
    for info in EXT:
        d = ROOT / info[0]
        d.mkdir(exist_ok=True)
        (d / 'index.html').write_text(page(info[0], info), encoding='utf-8')
    print('pages:', 1 + len(EXT), 'mode:', MODE)
    # 사이트맵: <!-- open:start --> ~ <!-- open:end --> 사이를 새로 쓴다
    sm = ROOT.parent.parent / 'sitemap.xml'
    urls = [f'{SITE}/tools/open/'] + [f'{SITE}/tools/open/{x[0]}/' for x in EXT]
    block = '<!-- open:start -->\n' + ''.join(f'  <url><loc>{u}</loc><changefreq>monthly</changefreq><priority>{"0.8" if u.endswith("/open/") else "0.6"}</priority></url>\n' for u in urls) + '  <!-- open:end -->'
    t = sm.read_text(encoding='utf-8')
    if '<!-- open:start -->' in t:
        t = re.sub(r'<!-- open:start -->[\s\S]*?<!-- open:end -->', block, t)
    else:
        t = t.replace('</urlset>', '  ' + block + '\n</urlset>')
    sm.write_text(t, encoding='utf-8')


if __name__ == '__main__':
    main()
