
// トップレベル項目（フォルダ分けしない単独ページ）
const SODENMIR_TOP_ITEMS = [
    { label: "PROFILE", dir: "/contents/PROFILE/", path: "/contents/PROFILE/index.html", icon: "/images/icons/profile.png" },
];

// フォルダ分けされたグループ項目
const SODENMIR_GROUPS = [
    {
        label: "TOOLS", icon: "/images/icons/tools.png",
        items: [
            { label: "GLYPHALT", dir: "/contents/GLYPHALT/", path: "/contents/GLYPHALT/index.html", icon: "/images/icons/tools.png" },
            { label: "TEXTALT", dir: "/contents/TEXTALT/", path: "/contents/TEXTALT/index.html", icon: "/images/icons/tools.png" },
            { label: "TENOMOJI", dir: "/contents/TENOMOJI/", path: "/contents/TENOMOJI/index.html", icon: "/images/icons/tenomoji.png" },
            { label: "PALETALT", dir: "/contents/PALETALT/", path: "/contents/PALETALT/index.html", icon: "/images/icons/paletalt.png" },
            { label: "ANIMALT", dir: "/contents/ANIMALT/", path: "/contents/ANIMALT/index.html", icon: "/images/icons/animalt.png" },
            { label: "PRISMALT", dir: "/contents/PRISMALT/", path: "/contents/PRISMALT/index.html", icon: "/images/icons/prismalt.png" },
            { label: "KONVERT", dir: "/contents/KONVERT/", path: "/contents/KONVERT/index.html", icon: "/images/icons/konvert.png" },
        ],
    },
    {
        label: "GAMES", icon: "/images/icons/games.png",
        items: [
            { label: "FLAKALT", dir: "/contents/FLAKALT/", path: "/contents/FLAKALT/index.html", icon: "/images/icons/flight.png" },
            { label: "LOGICALT", dir: "/contents/LOGICALT/", path: "/contents/LOGICALT/index.html", icon: "/images/icons/logic.png" },
            { label: "PAYPHONE", dir: "/contents/PAYPHONE/", path: "/contents/PAYPHONE/index.html", icon: "/images/icons/games.png" },
        ],
    },
    {
        // 試作置き場。中身はこれから足す
        label: "SANDBOX", icon: "/images/icons/sandbox.png",
        items: [
            // exact: true は /contents/SANDBOX/ と index.html でだけ選択中（試作ページ側では光らせない）
            { label: "SANDBOX_HOME", dir: "/contents/SANDBOX/", path: "/contents/SANDBOX/index.html", icon: "/images/icons/sandbox.png", exact: true },
            { label: "T2Sound", jp: "ティーツーサウンド", dir: "/contents/SANDBOX/SONIC_ASCII/", path: "/contents/SANDBOX/SONIC_ASCII/index.html", icon: "/images/icons/sandbox.png", desc: "音でテキストをやり取りする実験" },
            { label: "CRT-EFF", jp: "ｼｰｱｰﾙﾃｨ-ｴﾌ", dir: "/contents/SANDBOX/CRT_EFF/", path: "/contents/SANDBOX/CRT_EFF/index.html", icon: "/images/icons/sandbox.png", desc: "ブラウン管風エフェクトの実験" },
        ],
    },
    {
        label: "WORKS", icon: "/images/icons/folder.png",
        items: [
            { label: "GALLERY", dir: "/contents/GALLERY/", path: "/contents/GALLERY/index.html", icon: "/images/icons/gallery.png" },
            { label: "ASSETS", dir: "/contents/ASSETS/", path: "/contents/ASSETS/index.html", icon: "/images/icons/folders.png" },
            { label: "SOFTWARE", dir: "/contents/SOFTWARE/", path: "/contents/SOFTWARE/index.html", icon: "/images/icons/software.png" },
            { label: "POEM", dir: "/contents/POEM/", path: "/contents/POEM/index.html", icon: "/images/icons/folder.png" },
            { label: "THOUGHTS", dir: "/contents/THOUGHTS/", path: "/contents/THOUGHTS/index.html", icon: "/images/icons/folder.png" },
            { label: "FONT", dir: "/contents/FONT/", path: "/contents/FONT/index.html", icon: "/images/icons/fonts.png" },
        ],
    },
    {
        label: "OTHER", icon: "/images/icons/folder.png",
        items: [
            { label: "LINK", dir: "/contents/LINKS/", path: "/contents/LINKS/index.html", icon: "/images/icons/link.png" },
            { label: "POLICY", dir: "/contents/POLICY/", path: "/contents/POLICY/index.html", icon: "/images/icons/policy.png" },
            { label: "UPDATE", dir: "/contents/UPDATE/", path: "/contents/UPDATE/index.html", icon: "/images/icons/update.png" },
        ],
    },
];

(function () {
    function init() {
        // ディレクトリ単位でアクティブ判定（大文字/小文字ゆれにも強い）
        const currentPath = location.pathname.toLowerCase();
        const isActive = (item) => item.exact
            ? (currentPath === item.dir.toLowerCase() || currentPath === item.path.toLowerCase())
            : currentPath.startsWith(item.dir.toLowerCase());
        const inSandbox = currentPath.startsWith('/contents/sandbox/');
        const groupIsActive = (group) => group.items.some(isActive) || (group.label === 'SANDBOX' && inSandbox);

        function makeLink(item, { row } = {}) {
            const link = document.createElement('a');
            link.className = row ? 'sodenmir-row-item' : 'sodenmir-top-item';
            link.href = item.path;
            if (isActive(item)) link.classList.add('active');

            const img = document.createElement('img');
            img.src = item.icon;
            img.alt = '';
            img.className = row ? 'sodenmir-row-icon' : 'sodenmir-top-icon';

            const span = document.createElement('span');
            span.textContent = item.label;
            span.className = row ? 'sodenmir-row-text' : 'sodenmir-top-text';

            link.appendChild(img);
            link.appendChild(span);
            return link;
        }

        function makeGroup(group) {
            const details = document.createElement('details');
            details.className = 'sodenmir-group';
            if (groupIsActive(group)) details.open = true;

            const summary = document.createElement('summary');
            summary.className = 'sodenmir-group-summary';

            const img = document.createElement('img');
            img.src = group.icon;
            img.alt = '';
            img.className = 'sodenmir-top-icon';

            const span = document.createElement('span');
            span.textContent = group.label;
            span.className = 'sodenmir-top-text';

            const caret = document.createElement('span');
            caret.className = 'sodenmir-caret';
            caret.setAttribute('aria-hidden', 'true');

            summary.appendChild(img);
            summary.appendChild(span);
            summary.appendChild(caret);
            details.appendChild(summary);

            const panel = document.createElement('div');
            panel.className = 'sodenmir-group-panel';
            group.items.forEach((item) => panel.appendChild(makeLink(item, { row: true })));
            details.appendChild(panel);

            return details;
        }

        const topbar = document.createElement('header');
        topbar.id = 'sodenmir-topbar';
        // ハロウィン（見ている人のタイムゾーンで 10/31 の 00:00:00〜23:59:59）だけタイルを替える。
        // 判定は読み込み時の1回だけ。日付が変わっても遷移かリロードまではそのまま
        const now = new Date();
        // SANDBOX 以下は専用タイルで、季節タイルは付けない
        if (inSandbox) topbar.classList.add('sodenmir-sandbox');
        else if (now.getMonth() === 9 && now.getDate() === 31) topbar.classList.add('sodenmir-halloween');

        const branding = document.createElement('a');
        branding.className = 'sodenmir-branding';
        branding.href = '/';
        branding.innerHTML =
            '<img src="/images/avatar/tenokun_icon.gif" alt="送電世界" class="sodenmir-brand-icon">' +
            '<img src="/images/title/banner.png" alt="送電世界 そーでんみーる//Soden-mir" class="sodenmir-brand-banner">';
        topbar.appendChild(branding);

        const nav = document.createElement('nav');
        nav.id = 'sodenmir-nav';
        SODENMIR_TOP_ITEMS.forEach((item) => nav.appendChild(makeLink(item)));
        SODENMIR_GROUPS.forEach((group) => nav.appendChild(makeGroup(group)));
        topbar.appendChild(nav);

        const mobileToggle = document.createElement('button');
        mobileToggle.id = 'sodenmir-mobile-toggle';
        mobileToggle.type = 'button';
        mobileToggle.textContent = 'MENU';
        topbar.appendChild(mobileToggle);

        // BGM の再生ボタン（1つだけ。デスクトップは nav の先頭＝PROFILE の左、モバイルは MENU の左へ動かす）。
        // 音声は最初に押されたときに初めて作る（開いただけでは読み込まない）
        const bgmButton = document.createElement('button');
        bgmButton.id = 'sodenmir-bgm';
        bgmButton.type = 'button';
        const bgmImg = document.createElement('img');
        bgmImg.width = 16;
        bgmImg.height = 16;
        bgmImg.alt = '';
        bgmButton.appendChild(bgmImg);
        let bgmAudio = null;
        const setBgm = (playing) => {
            bgmImg.src = playing ? '/images/buttons/button_stop.png' : '/images/buttons/button_play.png';
            const label = playing ? 'Stop' : 'Play';
            bgmButton.setAttribute('aria-label', label);
            bgmButton.title = label;
        };
        setBgm(false);
        bgmButton.addEventListener('click', () => {
            if (!bgmAudio) {
                bgmAudio = new Audio('/sounds/good_morning_humankind.mp3');
                bgmAudio.addEventListener('ended', () => setBgm(false));
            }
            if (!bgmAudio.paused) {
                bgmAudio.pause();
                bgmAudio.currentTime = 0;
                setBgm(false);
                return;
            }
            setBgm(true);
            const p = bgmAudio.play();
            if (p && p.catch) p.catch(() => setBgm(false));
        });
        const placeBgm = () => {
            if (matchMedia('(max-width: 720px)').matches) topbar.insertBefore(bgmButton, mobileToggle);
            else nav.insertBefore(bgmButton, nav.firstChild);
        };
        placeBgm();
        matchMedia('(max-width: 720px)').addEventListener('change', placeBgm);

        document.body.insertBefore(topbar, document.body.firstChild);
        document.body.classList.add('sodenmir-has-topbar');

        const mobileNav = document.createElement('nav');
        mobileNav.id = 'sodenmir-mobile-nav';
        SODENMIR_TOP_ITEMS.forEach((item) => mobileNav.appendChild(makeLink(item, { row: true })));
        SODENMIR_GROUPS.forEach((group) => mobileNav.appendChild(makeGroup(group)));
        document.body.insertBefore(mobileNav, topbar.nextSibling);

        // alt.css のモバイルナビは上部ナビの真下に被せるので、高さを実測して渡す。
        // 画像の読み込み前は低く出るので、load でも測り直す。
        const syncTopbarHeight = () => document.documentElement.style
            .setProperty('--sodenmir-topbar-h', topbar.offsetHeight + 'px');
        syncTopbarHeight();
        addEventListener('resize', syncTopbarHeight);
        topbar.querySelectorAll('img').forEach((img) => img.addEventListener('load', syncTopbarHeight));

        mobileToggle.addEventListener('click', () => {
            const open = mobileNav.classList.toggle('open');
            mobileToggle.classList.toggle('open', open);
        });

        // ファビコン：開いているページの項目のアイコン（16x16）を使う。ツール単体でブクマしたときに見分けられるように。
        // 当てはまる項目が無いページ（HOME など）は favicon.ico のまま
        const allItems = SODENMIR_TOP_ITEMS.concat(...SODENMIR_GROUPS.map((g) => g.items));
        const currentItem = allItems.find(isActive);
        if (currentItem) {
            document.querySelectorAll('link[rel~="icon"]').forEach((l) => l.remove());
        }
        if (!document.querySelector('link[rel~="icon"]')) {
            const favicon = document.createElement('link');
            favicon.rel = 'icon';
            if (currentItem) {
                favicon.type = 'image/png';
                favicon.sizes = '16x16';
                favicon.href = currentItem.icon;
            } else {
                favicon.href = '/favicon.ico';
            }
            document.head.appendChild(favicon);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
