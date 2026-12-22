(() => {
    'use strict';

    // =========================================================================
    // 1. 全21ページデータ
    // =========================================================================
    const PAGES = [
        {
            code: 'P-01', category: 'profiles',
            href: '/contents/PROFILE/index.html', icon: '/images/icons/profile.png',
            jp: 'プロフィール', en: 'PROFILE', desc: 'てのくんについて',
            guide: '管理人「てのくん（一微餅ての）」の自己紹介ページです。'
        },
        {
            code: 'T-01', category: 'tools',
            href: '/contents/GLYPHALT/index.html', icon: '/images/icons/tools.png',
            jp: 'グリファルト', en: 'GLYPHALT', desc: '画像をMSX風アートに変換',
            guide: '画像をレトロPC「MSX」風の色付き2レイヤードットタイル・文字グリフへ変換します。'
        },
        {
            code: 'T-02', category: 'tools',
            href: '/contents/TEXTALT/index.html', icon: '/images/icons/tools.png',
            jp: 'テキスタルト', en: 'TEXTALT', desc: '画像をアスキーアートに変換',
            guide: '画像をアスキーアート（AA）に変換します。単純な明暗での変換をせず、輪郭表現を精細に行えます。'
        },
        {
            code: 'T-03', category: 'tools',
            href: '/contents/TENOMOJI/index.html', icon: '/images/icons/tenomoji.png',
            jp: 'てのもじ', en: 'TENOMOJI', desc: 'ての文字でアンチ検閲',
            guide: '入力した文章・単語を、視認性を維持したまま、字形の類似する特殊文字に変換します。'
        },
        {
            code: 'T-04', category: 'tools',
            href: '/contents/PALETALT/index.html', icon: '/images/icons/paletalt.png',
            jp: 'パレタルト', en: 'PALETALT', desc: '画像からカラーパレットを抽出',
            guide: '画像を配色パレットに変換します。ドット絵制作・配色の参考に活用してください。'
        },
        {
            code: 'T-05', category: 'tools',
            href: '/contents/ANIMALT/index.html', icon: '/images/icons/animalt.png',
            jp: 'アニマルト', en: 'ANIMALT', desc: '画像・動画を色付きASCII/ANSIアートに変換',
            guide: '画像・動画を色付きASCII/ANSI風アートに変換します。GLYPHALTとTEXTALTの技術を盛り込んだ集大成です。'
        },
        {
            code: 'T-06', category: 'tools',
            href: '/contents/PRISMALT/index.html', icon: '/images/icons/prismalt.png',
            jp: 'プリズマルト', en: 'PRISMALT', desc: '光とガラスで壁紙をつくる分光レンダラ',
            guide: '光の屈折・分光表現のシミュレーターです、そのまま画像・動画として書き出せます。'
        },
        {
            code: 'T-07', category: 'tools',
            href: '/contents/KONVERT/index.html', icon: '/images/icons/konvert.png',
            jp: 'コンバート', en: 'KONVERT', desc: '画像にスポイラーを被せ差分を格納するツール',
            guide: '見た目は伏せ画像（スポイラー）のまま、PNGファイル内部に元の差分画像を格納・復元できるツールです。復号キーも設定できます。'
        },
        {
            code: 'G-01', category: 'games',
            href: '/contents/FLAKALT/index.html', icon: '/images/icons/flight.png',
            jp: 'フラカルト', en: 'FLAKALT', desc: 'ワイヤーフレームの地対空射撃シミュレーター',
            guide: 'MS-DOSゲーム風の3D地対空射撃ゲームです。'
        },
        {
            code: 'G-02', category: 'games',
            href: '/contents/LOGICALT/index.html', icon: '/images/icons/logic.png',
            jp: 'ロジカルト', en: 'LOGICALT', desc: 'ドットで描く論理回路シミュレーター',
            guide: 'ピクセルで動かす論理回路シミュレーターです。粉遊びからモロに影響を受けて作りました。'
        },
        {
            code: 'G-03', category: 'games',
            href: '/contents/PAYPHONE/index.html', icon: '/images/icons/games.png',
            jp: '公衆電話', en: 'PAYPHONE', desc: '',
            guide: '',
            obfuscated: true
        },
        {
            code: 'S-01', category: 'sandbox',
            href: '/contents/SANDBOX/index.html', icon: '/images/icons/sandbox.png',
            jp: 'サンドボックス', en: 'SANDBOX', desc: '試作置き場',
            guide: '実験・試作品が置いてあります。開くと専用ホームに飛びます。'
        },
        {
            code: 'W-01', category: 'works',
            href: '/contents/GALLERY/index.html', icon: '/images/icons/gallery.png',
            jp: 'ギャラリー', en: 'GALLERY', desc: 'てのくんのドット絵作品ギャラリー',
            guide: '僕のドット絵を並べてあります、DLもできます。'
        },
        {
            code: 'W-02', category: 'works',
            href: '/contents/ASSETS/index.html', icon: '/images/icons/folders.png',
            jp: 'アセット', en: 'ASSETS', desc: 'サーバーで使ってる画像ギャラリー',
            guide: 'このサイトで使われている画像のギャラリーです。もう使われていない画像もあります。'
        },
        {
            code: 'W-03', category: 'works',
            href: '/contents/SOFTWARE/index.html', icon: '/images/icons/software.png',
            jp: 'ソフトウェア', en: 'SOFTWARE', desc: 'てのくんのソフトウェア配布',
            guide: 'Windows向けに制作したフリーソフトの配布ページです。すべてMITライセンスです。'
        },
        {
            code: 'W-04', category: 'works',
            href: '/contents/POEM/index.html', icon: '/images/icons/folder.png',
            jp: 'ポエム', en: 'POEM', desc: '眠い時に書いた文章/ポエム',
            guide: '自動筆記のアーカイブです。'
        },
        {
            code: 'W-05', category: 'works',
            href: '/contents/THOUGHTS/index.html', icon: '/images/icons/folder.png',
            jp: 'かんがえごと', en: 'THOUGHTS', desc: '考えたこと・呟き',
            guide: 'X(Twitter)の呟きには入り切らない言葉のアーカイブです。'
        },
        {
            code: 'W-06', category: 'works',
            href: '/contents/FONT/index.html', icon: '/images/icons/fonts.png',
            jp: 'フォント', en: 'FONT', desc: 'てのくん自作フォントの配布',
            guide: '僕の自作フォントの配布ページです。試し打ちプレビューもあります。'
        },
        {
            code: 'O-01', category: 'others',
            href: '/contents/LINKS/index.html', icon: '/images/icons/link.png',
            jp: 'リンク', en: 'LINK', desc: 'その他リンク',
            guide: 'XやYouTube、pixiv、VRChatなど僕が活動している外部アカウントやSNSへのリンク集です。'
        },
        {
            code: 'O-02', category: 'others',
            href: '/contents/POLICY/index.html', icon: '/images/icons/policy.png',
            jp: '規約', en: 'POLICY', desc: '規約:僕の作ったツール・ドット絵などを利用したい時に',
            guide: 'サイト内のツール生成物、ドット絵、フォントやソフトウェアを利用する際の利用条件・ガイドラインをまとめています。'
        },
        {
            code: 'O-03', category: 'others',
            href: '/contents/UPDATE/index.html', icon: '/images/icons/update.png',
            jp: '更新履歴', en: 'UPDATE', desc: '更新履歴。',
            guide: 'サイトのアップデートログです。⋯⋯読むの？イースターエッグも無いよ？'
        }
    ];

    const mod = (n, m) => ((n % m) + m) % m;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const wrapDelta = (d, n) => {
        let r = mod(d, n);
        if (r > n / 2) r -= n;
        return r;
    };

    const easeInQuart = (t) => t * t * t * t;
    const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);
    const easeOutBackSoft = (t) => {
        const c1 = 0.85;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    };

    // =========================================================================
    // 2. Minecraft §k 風リアルタイム文字化け＆説明カード描画
    // =========================================================================
    const OBF_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+[]{}|;:,./<>?~';
    const OBF_LEAD_MASK = 'XXXXXXXXXX XXXXXXXX';
    const OBF_TEXT_MASK = 'XXXXXXXXXXXX XXXXXXXXXX XXXXXX\nXXXXXXXXX XXXXXXXXXXXXX XXXX';

    function fillObfuscated(mask) {
        let out = '';
        for (let i = 0; i < mask.length; i++) {
            const ch = mask[i];
            if (ch === ' ' || ch === '\n') {
                out += ch;
            } else {
                out += OBF_CHARS[Math.floor(Math.random() * OBF_CHARS.length)];
            }
        }
        return out;
    }

    function applyTextOrObf(el, text, isObf, obfMask) {
        if (!el) return;
        if (isObf) {
            el.classList.add('is-obfuscated');
            el.setAttribute('data-obf-mask', obfMask);
            el.textContent = fillObfuscated(obfMask);
        } else {
            el.classList.remove('is-obfuscated');
            el.removeAttribute('data-obf-mask');
            el.textContent = text;
        }
    }

    let obfTimerId = null;
    let getActiveObfTargets = () => [];

    function tickObfuscation() {
        const targets = getActiveObfTargets();
        if (targets.length === 0) {
            clearInterval(obfTimerId);
            obfTimerId = null;
            return;
        }
        for (const el of targets) {
            const mask = el.getAttribute('data-obf-mask');
            if (mask) el.textContent = fillObfuscated(mask);
        }
    }

    function syncObfuscationLoop() {
        const targets = getActiveObfTargets();
        if (targets.length > 0) {
            if (!obfTimerId) {
                obfTimerId = setInterval(tickObfuscation, 50);
            }
        } else if (obfTimerId) {
            clearInterval(obfTimerId);
            obfTimerId = null;
        }
    }

    const descCard = document.getElementById('desc-card');
    const descCardInner = document.getElementById('desc-card-inner');
    const descIcon = document.getElementById('desc-icon');
    const descJp = document.getElementById('desc-jp');
    const descEn = document.getElementById('desc-en');
    const descLead = document.getElementById('desc-lead');
    const descText = document.getElementById('desc-text');
    const descOpenBtn = document.getElementById('desc-open-btn');

    let displayedCode = null;
    let refreshConnector = () => {};

    function renderDescCard(item, animate = true) {
        if (!item) return;
        const changed = displayedCode !== null && displayedCode !== item.code;
        displayedCode = item.code;

        const isObf = Boolean(item.obfuscated);

        if (descCard) descCard.setAttribute('data-card', item.category);
        if (descIcon) descIcon.src = item.icon;
        if (descJp) descJp.textContent = item.jp;
        if (descEn) descEn.textContent = item.en;
        applyTextOrObf(descLead, item.desc || item.jp, isObf, OBF_LEAD_MASK);
        applyTextOrObf(descText, item.guide || '', isObf, OBF_TEXT_MASK);
        if (descOpenBtn) descOpenBtn.href = item.href;

        if (animate && changed && descCardInner) {
            descCardInner.classList.remove('is-updating');
            void descCardInner.offsetWidth;
            descCardInner.classList.add('is-updating');
        }
        syncObfuscationLoop();
        refreshConnector();
    }

    // =========================================================================
    // 3. メインコントローラー（3モード切替 ＋ 共有カードレイヤー ＋ カテゴリー）
    // =========================================================================
    function initDirectory() {
        const selectorMain = document.getElementById('selector-main');
        const ringStage = document.getElementById('ring-stage');
        const ringLayer = document.getElementById('ring-cards-layer');
        const connectorLines = document.getElementById('connector-lines');
        const connLineTop = document.getElementById('conn-line-top');
        const connLineBottom = document.getElementById('conn-line-bottom');
        const guidesView = document.getElementById('guides-view');
        const descMascot = document.getElementById('desc-mascot');

        const modeBtns = [...document.querySelectorAll('.mode-tab[data-view-mode]')];
        const filterBtns = [...document.querySelectorAll('.cat-tab')];

        // カテゴリータブ件数を PAGES から自動同期
        filterBtns.forEach((btn) => {
            const f = btn.getAttribute('data-filter');
            const countEl = btn.querySelector('.cat-count');
            if (!countEl) return;
            const count = f === 'all' ? PAGES.length : PAGES.filter((p) => p.category === f).length;
            countEl.textContent = String(count);
        });

        let viewMode = 'ring'; // 'ring' | 'cards' | 'guides'
        let activeFilter = 'all';
        let filteredPages = PAGES.slice();

        getActiveObfTargets = () => {
            if (viewMode === 'ring' && selectorMain && !selectorMain.hidden) {
                const list = [];
                if (descLead && descLead.hasAttribute('data-obf-mask')) list.push(descLead);
                if (descText && descText.hasAttribute('data-obf-mask')) list.push(descText);
                return list;
            }
            if (viewMode === 'guides' && guidesView && !guidesView.hidden) {
                return [...guidesView.querySelectorAll('[data-obf-mask]')];
            }
            return [];
        };

        let targetPos = 0;
        let scrollPos = 0;
        let activeIdx = 0;

        let activeEntries = [];
        let exitingEntries = [];
        let transitionEndTime = 0;
        let dealCtx = null;
        let collectCtx = null;

        let snapTimer = null;
        let wheelAccum = 0;
        let isWheeling = false;
        let wheelIdleTimer = null;
        let isKeying = false;
        let keyIdleTimer = null;
        let descUpdateTimer = null;
        let modeTimers = [];

        const DRAG_THRESHOLD = 5;
        let dragging = false;
        let dragStartY = 0;
        let dragStartPos = 0;
        let dragMoved = 0;
        let suppressClick = false;
        let dragPointerId = null;
        let capturedPointer = false;

        const SVG_NS = 'http://www.w3.org/2000/svg';
        const BADGE_NUM_5X6 = {
            '0': ['.111.', '11.11', '11.11', '11.11', '11.11', '.111.'],
            '1': ['..11.', '.111.', '..11.', '..11.', '..11.', '.1111'],
            '2': ['.111.', '11.11', '...11', '..11.', '.11..', '11111'],
            '3': ['1111.', '...11', '.111.', '...11', '11.11', '.111.'],
            '4': ['..11.', '.111.', '11.11', '11111', '...11', '...11'],
            '5': ['11111', '11...', '1111.', '...11', '11.11', '.111.'],
            '6': ['.111.', '11...', '1111.', '11.11', '11.11', '.111.'],
            '7': ['11111', '11.11', '...11', '..11.', '..11.', '..11.'],
            '8': ['.111.', '11.11', '.111.', '11.11', '11.11', '.111.'],
            '9': ['.111.', '11.11', '.1111', '...11', '...11', '.111.']
        };

        function addModeTimer(fn, ms) {
            const id = setTimeout(() => {
                modeTimers = modeTimers.filter((t) => t !== id);
                fn();
            }, ms);
            modeTimers.push(id);
            return id;
        }

        function clearModeTimers() {
            modeTimers.forEach((id) => clearTimeout(id));
            modeTimers = [];
        }

        /** 5x6 ピクセル数字2桁をアンチエイリアス無しの SVG で生成する */
        function createBadgeNumSvg(digits) {
            const svg = document.createElementNS(SVG_NS, 'svg');
            svg.setAttribute('class', 'card-num');
            svg.setAttribute('width', '12');
            svg.setAttribute('height', '6');
            svg.setAttribute('viewBox', '0 0 12 6');
            svg.setAttribute('shape-rendering', 'crispEdges');
            svg.setAttribute('aria-hidden', 'true');

            const text = String(digits || '').padStart(2, '0').slice(-2);
            for (let d = 0; d < 2; d++) {
                const glyph = BADGE_NUM_5X6[text[d]];
                if (!glyph) continue;
                const ox = d === 0 ? 0 : 7;
                for (let y = 0; y < glyph.length; y++) {
                    const row = glyph[y];
                    for (let x = 0; x < row.length; x++) {
                        if (row[x] === '1') {
                            const rect = document.createElementNS(SVG_NS, 'rect');
                            rect.setAttribute('x', String(ox + x));
                            rect.setAttribute('y', String(y));
                            rect.setAttribute('width', '1');
                            rect.setAttribute('height', '1');
                            rect.setAttribute('fill', '#111133');
                            svg.appendChild(rect);
                        }
                    }
                }
            }
            return svg;
        }

        function createCardElement(item) {
            const a = document.createElement('a');
            a.className = 'ring-card';
            a.setAttribute('data-card', item.category);
            a.href = item.href;

            const icon = document.createElement('img');
            icon.className = 'card-icon';
            icon.src = item.icon;
            icon.width = 32;
            icon.height = 32;
            icon.alt = '';

            const digits = (item.code.split('-')[1] || '').trim();
            const numSvg = createBadgeNumSvg(digits);

            const jp = document.createElement('span');
            jp.className = 'card-jp';
            jp.textContent = item.jp;

            const en = document.createElement('span');
            en.className = 'card-en';
            en.textContent = item.en;

            a.appendChild(icon);
            a.appendChild(numSvg);
            a.appendChild(jp);
            a.appendChild(en);

            a.addEventListener('click', (e) => {
                // カード一覧モードでは常に1クリックで直接リンク遷移
                if (viewMode === 'cards') return;
                if (viewMode !== 'ring') {
                    e.preventDefault();
                    return;
                }
                if (suppressClick) {
                    e.preventDefault();
                    return;
                }
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                const idx = filteredPages.findIndex((p) => p.code === item.code);
                if (idx < 0) {
                    e.preventDefault();
                    return;
                }
                if (idx !== activeIdx) {
                    e.preventDefault();
                    rotateToIndex(idx);
                }
            });

            return a;
        }

        // =====================================================================
        // 停止判定 ＆ 停止後 100ms 遅延更新（リングモード専用）
        // =====================================================================
        function isRingSettled() {
            if (viewMode !== 'ring') return false;
            if (dragging || isWheeling || isKeying) return false;
            if (Math.abs(targetPos - scrollPos) > 0.035) return false;
            if (transitionEndTime > 0 || exitingEntries.length > 0 || dealCtx !== null || collectCtx !== null) return false;
            if (activeEntries.some((e) => e.anim !== null)) return false;
            return true;
        }

        function cancelDescPending() {
            if (descUpdateTimer !== null) {
                clearTimeout(descUpdateTimer);
                descUpdateTimer = null;
            }
        }

        function scheduleDescUpdate() {
            if (!isRingSettled()) {
                cancelDescPending();
                return;
            }
            const item = filteredPages[activeIdx];
            if (!item || item.code === displayedCode) {
                cancelDescPending();
                return;
            }
            if (descUpdateTimer !== null) return;

            descUpdateTimer = setTimeout(() => {
                descUpdateTimer = null;
                if (!isRingSettled()) return;
                const current = filteredPages[activeIdx];
                if (current && current.code !== displayedCode) {
                    renderDescCard(current, true);
                }
            }, 100);
        }

        function syncSelectionUI(idx) {
            const N = filteredPages.length;
            if (!N) return;
            activeIdx = mod(idx, N);
            const item = filteredPages[activeIdx];
            if (connectorLines) connectorLines.setAttribute('data-card', item.category);

            if (!isRingSettled()) {
                cancelDescPending();
            } else {
                scheduleDescUpdate();
            }
        }

        // =====================================================================
        // 座標計算：リング軌道 / カード一覧グリッド / 展開ライン
        // =====================================================================
        const SMALL_N_ANGLE_STEP = {
            2: 0.72,
            3: 0.68,
            4: 0.54,
            5: 0.52
        };

        function getRingMetrics() {
            const stageW = ringStage.clientWidth || 680;
            const stageH = ringStage.clientHeight || 520;
            const CARD_W = 448;
            const halfCardH = 32;
            const fitScale = stageW < 580 ? Math.min(1, Math.max(0.48, (stageW - 110) / CARD_W)) : 1;
            const renderedW = CARD_W * fitScale;
            const leftPad = Math.max(6, Math.round(8 * fitScale));
            const rightPad = Math.max(10, Math.round(14 * fitScale));
            const availSpan = Math.max(48, stageW - renderedW - leftPad - rightPad);
            const activePop = Math.min(16, Math.max(6, Math.round(availSpan * 0.08)));
            const Rx = Math.min(110, Math.max(24, Math.floor((availSpan - activePop) * 0.5)));
            const centerX = leftPad + Rx;
            const Ry = Math.max(125, Math.min(176, Math.round(stageH * 0.34)));
            return { fitScale, centerX, Rx, activePop, Ry, halfCardH };
        }

        function getGridMetrics(N) {
            const stageW = ringStage.clientWidth || 1132;
            const CARD_W = 448;
            const CARD_H = 64;
            const colGap = 12;
            const rowGap = 10;
            const topPad = 12;
            const cols = stageW >= 900 ? 3 : (stageW >= 600 ? 2 : 1);
            const maxCardW = (stageW - (cols - 1) * colGap - (cols === 1 ? 12 : 0)) / cols;
            const fitScale = Math.min(1, Math.max(0.5, maxCardW / CARD_W));
            const renderedW = CARD_W * fitScale;
            const renderedH = CARD_H * fitScale;
            const totalGridW = cols * renderedW + (cols - 1) * colGap;
            const startX = Math.max(0, Math.round((stageW - totalGridW) * 0.5));
            const rows = Math.max(1, Math.ceil(N / cols));
            const stageH = Math.max(240, Math.round(topPad * 2 + rows * renderedH + Math.max(0, rows - 1) * rowGap));
            return { stageW, stageH, cols, colGap, rowGap, topPad, fitScale, renderedW, renderedH, startX, CARD_H };
        }

        function computeGridTarget(i, gm, actualStageH) {
            const row = Math.floor(i / gm.cols);
            const col = i % gm.cols;
            const x = gm.startX + col * (gm.renderedW + gm.colGap);
            const topFromStageTop = gm.topPad + row * (gm.renderedH + gm.rowGap);
            const y = topFromStageTop - actualStageH / 2 - (gm.CARD_H / 2) * (1 - gm.fitScale);
            return {
                x,
                y,
                opacity: 1,
                sat: 1,
                bri: 1,
                zIndex: 20 + i,
                isBack: false,
                isActive: false
            };
        }

        function computeCardTarget(i, pos, N, m) {
            const nearestIdx = mod(Math.round(pos), N);

            if (N === 1) {
                return {
                    x: m.centerX + m.Rx + m.activePop,
                    y: -m.halfCardH,
                    opacity: 1,
                    sat: 1,
                    bri: 1,
                    zIndex: 215,
                    isBack: false,
                    isActive: true
                };
            }

            const hasBackSide = N >= 6;
            const angleStep = hasBackSide ? (Math.PI * 2) / N : (SMALL_N_ANGLE_STEP[N] || 0.52);
            const d = wrapDelta(i - pos, N);
            const theta = d * angleStep;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);
            const activeFactor = Math.max(0, 1 - Math.abs(d));

            let x, y, opacity, sat, bri, isBack = false;

            if (!hasBackSide) {
                const distNorm = Math.min(1, Math.abs(theta) / (Math.PI * 0.55));
                x = m.centerX + cosT * m.Rx + activeFactor * m.activePop;
                y = sinT * m.Ry - m.halfCardH;
                opacity = 0.62 + 0.38 * (1 - distNorm * 0.85);
                sat = 0.45 + 0.55 * (1 - distNorm);
                bri = 0.88 + 0.12 * (1 - distNorm);
            } else if (cosT >= 0) {
                x = m.centerX + cosT * m.Rx + activeFactor * m.activePop;
                y = sinT * m.Ry - m.halfCardH;
                opacity = 0.46 + 0.54 * Math.pow(cosT, 0.85);
                sat = 0.35 + 0.65 * cosT;
                bri = 0.86 + 0.14 * cosT;
            } else {
                isBack = true;
                const backDepth = -cosT;
                x = m.centerX + cosT * m.Rx;
                y = sinT * m.Ry * (1 - 0.04 * backDepth) - m.halfCardH;
                opacity = 0.16 + 0.32 * (1 + cosT);
                sat = 0.25;
                bri = 0.80 + 0.08 * (1 + cosT);
            }

            const isActive = (i === nearestIdx) && !isBack;
            const zIndex = Math.round((cosT + 1) * 100) + (isActive ? 15 : 0);
            return { x, y, opacity, sat, bri, zIndex, isBack, isActive };
        }

        function setLineCoords(line, x1, y1, x2, y2) {
            if (!line) return;
            line.setAttribute('x1', x1.toFixed(1));
            line.setAttribute('y1', y1.toFixed(1));
            line.setAttribute('x2', x2.toFixed(1));
            line.setAttribute('y2', y2.toFixed(1));
        }

        function updateConnectorLines() {
            if (!selectorMain || !connectorLines || !ringStage || !descCard) return;
            if (viewMode !== 'ring' || filteredPages.length === 0) {
                connectorLines.style.opacity = '0';
                return;
            }
            connectorLines.style.opacity = '';

            const mainRect = selectorMain.getBoundingClientRect();
            const ringRect = ringStage.getBoundingClientRect();
            const descRect = descCard.getBoundingClientRect();
            if (ringRect.width === 0 || descRect.width === 0) return;

            const m = getRingMetrics();
            const isHorizontal = descRect.left >= ringRect.right - 10;

            if (isHorizontal) {
                const x1 = (ringRect.left - mainRect.left) + (m.centerX + m.Rx + m.activePop + 448 * m.fitScale) - 1;
                const y1Top = (ringRect.top - mainRect.top) + ringRect.height / 2 - 31 * m.fitScale;
                const y1Bot = (ringRect.top - mainRect.top) + ringRect.height / 2 + 31 * m.fitScale;
                const x2 = (descRect.left - mainRect.left) + 1;
                const y2Top = (descRect.top - mainRect.top) + 1;
                const y2Bot = (descRect.bottom - mainRect.top) - 1;

                setLineCoords(connLineTop, x1, y1Top, x2, y2Top);
                setLineCoords(connLineBottom, x1, y1Bot, x2, y2Bot);
            } else {
                const x1Left = (ringRect.left - mainRect.left) + (m.centerX + m.Rx + m.activePop) + 16 * m.fitScale;
                const x1Right = (ringRect.left - mainRect.left) + (m.centerX + m.Rx + m.activePop + 448 * m.fitScale) - 16 * m.fitScale;
                const y1 = (ringRect.top - mainRect.top) + ringRect.height / 2 + 31 * m.fitScale;
                const x2Left = (descRect.left - mainRect.left) + 1;
                const x2Right = (descRect.right - mainRect.left) - 1;
                const y2 = (descRect.top - mainRect.top) + 1;

                setLineCoords(connLineTop, x1Left, y1, x2Left, y2);
                setLineCoords(connLineBottom, x1Right, y1, x2Right, y2);
            }
        }
        refreshConnector = updateConnectorLines;

        function applyEntryVisual(entry, x, y, opacity, sat, bri, zIndex, isBack, isActive, fitScale) {
            entry.curX = x;
            entry.curY = y;
            entry.curOpacity = opacity;
            entry.curSat = sat;
            entry.curBri = bri;
            entry.curScale = fitScale;

            const card = entry.el;
            card.classList.toggle('is-active', isActive);
            card.classList.toggle('is-back', isBack);

            if (isBack || entry.exiting) {
                card.tabIndex = -1;
                card.setAttribute('aria-hidden', 'true');
            } else {
                card.removeAttribute('tabindex');
                card.removeAttribute('aria-hidden');
            }

            const tx = fitScale === 1 ? Math.round(x) : Number(x.toFixed(1));
            const ty = fitScale === 1 ? Math.round(y) : Number(y.toFixed(1));

            card.style.opacity = clamp(opacity, 0, 1).toFixed(3);
            card.style.zIndex = String(zIndex);
            card.style.setProperty('--card-sat', sat.toFixed(3));
            card.style.setProperty('--card-bri', bri.toFixed(3));
            card.style.transform = fitScale === 1
                ? `translate3d(${tx}px, ${ty}px, 0)`
                : `translate3d(${tx}px, ${ty}px, 0) scale(${fitScale.toFixed(4)})`;
        }

        function layoutRing(now = performance.now()) {
            const N = filteredPages.length;
            const isCardsMode = viewMode === 'cards';
            const ringMetrics = isCardsMode ? null : getRingMetrics();
            const gridMetrics = isCardsMode ? getGridMetrics(N) : null;
            const actualStageH = isCardsMode ? (ringStage.clientHeight || gridMetrics.stageH) : 0;

            if (!isCardsMode && viewMode === 'ring' && N > 0 && !dealCtx && !collectCtx) {
                const currentNearest = mod(Math.round(scrollPos), N);
                if (currentNearest !== activeIdx) {
                    syncSelectionUI(currentNearest);
                }
            }

            let stillAnimating = false;

            // 1. 退出中カード（easeInQuart で左方向 -300px へ抜き取り）
            if (exitingEntries.length > 0) {
                const remainingExit = [];
                for (const entry of exitingEntries) {
                    const anim = entry.anim;
                    const rawT = (now - anim.startTime - anim.delay) / anim.duration;
                    const t = clamp(rawT, 0, 1);
                    const e = easeInQuart(t);
                    const x = anim.fromX - 300 * e;
                    const y = anim.fromY;
                    const opacity = anim.fromOpacity * (1 - e);

                    applyEntryVisual(
                        entry,
                        x, y, opacity,
                        anim.fromSat, anim.fromBri,
                        anim.zIndex,
                        true, false, anim.scale || 1
                    );

                    if (t < 1) {
                        stillAnimating = true;
                        remainingExit.push(entry);
                    } else {
                        entry.el.remove();
                    }
                }
                exitingEntries = remainingExit;
            }

            // 2. アクティブリスト内カード
            const dealProgressScroll = dealCtx
                ? dealCtx.startPos + (dealCtx.stepMs > 0 ? clamp((now - dealCtx.startTime) / dealCtx.stepMs, 0, Math.max(0, N - 1)) : 0)
                : 0;
            const curCollectPos = collectCtx
                ? collectCtx.startPos - (collectCtx.stepMs > 0 ? clamp((now - collectCtx.startTime) / collectCtx.stepMs, 0, Math.max(0, N - 1)) : 0)
                : 0;

            for (let i = 0; i < activeEntries.length; i++) {
                const entry = activeEntries[i];
                const target = isCardsMode
                    ? computeGridTarget(i, gridMetrics, actualStageH)
                    : computeCardTarget(i, scrollPos, N, ringMetrics);
                const targetScale = isCardsMode ? gridMetrics.fitScale : ringMetrics.fitScale;
                const anim = entry.anim;

                if (!anim) {
                    applyEntryVisual(
                        entry,
                        target.x, target.y, target.opacity,
                        target.sat, target.bri,
                        target.zIndex, target.isBack, target.isActive, targetScale
                    );
                    continue;
                }

                if (anim.mode === 'deal') {
                    if (now < anim.dealTime) {
                        // 未配出：元のリング位置で時計回りに回転を続ける
                        const rt = computeCardTarget(i, dealProgressScroll, N, dealCtx.metrics);
                        applyEntryVisual(
                            entry,
                            rt.x + dealCtx.offsetX,
                            rt.y + dealCtx.offsetY,
                            rt.opacity, rt.sat, rt.bri,
                            rt.zIndex, rt.isBack, rt.isActive,
                            dealCtx.metrics.fitScale
                        );
                        stillAnimating = true;
                        continue;
                    }

                    // 自分の番が来た瞬間に直前位置を凍結してグリッドマスへ飛ぶ
                    if (!anim.launched) {
                        anim.launched = true;
                        anim.fromX = entry.curX;
                        anim.fromY = entry.curY;
                        anim.fromOpacity = entry.curOpacity;
                        anim.fromSat = entry.curSat;
                        anim.fromBri = entry.curBri;
                        anim.fromScale = entry.curScale || dealCtx.metrics.fitScale;
                    }

                    const t = clamp((now - anim.dealTime) / anim.duration, 0, 1);
                    const e = easeOutQuint(t);
                    const x = lerp(anim.fromX, target.x, e);
                    const y = lerp(anim.fromY, target.y, e);
                    const opacity = lerp(anim.fromOpacity, 1, e);
                    const sat = lerp(anim.fromSat, 1, e);
                    const bri = lerp(anim.fromBri, 1, e);
                    const scale = lerp(anim.fromScale, targetScale, e);

                    applyEntryVisual(
                        entry,
                        x, y, opacity, sat, bri,
                        t < 1 ? 260 + i : target.zIndex,
                        false, false, scale
                    );

                    if (t < 1) {
                        stillAnimating = true;
                    } else {
                        entry.anim = null;
                    }
                    continue;
                }

                if (anim.mode === 'collect') {
                    if (now < anim.collectTime) {
                        // 待機中：グリッド元位置にそのまま留まる
                        applyEntryVisual(
                            entry,
                            anim.fromX, anim.fromY, 1, 1, 1,
                            220 + i,
                            false, false, anim.fromScale
                        );
                        stillAnimating = true;
                        continue;
                    }

                    const rt = computeCardTarget(i, curCollectPos, N, collectCtx.metrics);
                    const elapsed = now - anim.collectTime;
                    if (elapsed < anim.duration) {
                        // 飛行回収中：グリッド位置から回転中リング座標へ飛び込む
                        const p = easeOutQuint(clamp(elapsed / anim.duration, 0, 1));
                        const x = lerp(anim.fromX, rt.x, p);
                        const y = lerp(anim.fromY, rt.y, p);
                        const opacity = lerp(1, rt.opacity, p);
                        const sat = lerp(1, rt.sat, p);
                        const bri = lerp(1, rt.bri, p);
                        const scale = lerp(anim.fromScale, collectCtx.metrics.fitScale, p);
                        const zIndex = Math.round(lerp(220 + i, rt.zIndex, p));

                        applyEntryVisual(entry, x, y, opacity, sat, bri, zIndex, rt.isBack, false, scale);
                        stillAnimating = true;
                    } else {
                        // 合流済み：残りのカードが回収され終わるまで一緒に反時計回り回転
                        applyEntryVisual(
                            entry,
                            rt.x, rt.y, rt.opacity, rt.sat, rt.bri,
                            rt.zIndex, rt.isBack, rt.isActive,
                            collectCtx.metrics.fitScale
                        );
                        if (now < transitionEndTime) {
                            stillAnimating = true;
                        } else {
                            entry.anim = null;
                        }
                    }
                    continue;
                }

                const rawT = (now - anim.startTime - anim.delay) / anim.duration;
                const t = clamp(rawT, 0, 1);

                if (anim.mode === 'stay') {
                    const e = easeOutQuint(t);
                    const x = lerp(anim.fromX, target.x, e);
                    const y = lerp(anim.fromY, target.y, e);
                    const opacity = lerp(anim.fromOpacity, target.opacity, e);
                    const sat = lerp(anim.fromSat, target.sat, e);
                    const bri = lerp(anim.fromBri, target.bri, e);
                    const scale = lerp(anim.fromScale || targetScale, targetScale, e);

                    applyEntryVisual(
                        entry,
                        x, y, opacity, sat, bri,
                        target.zIndex, target.isBack, target.isActive, scale
                    );
                } else if (anim.mode === 'enter') {
                    const ePos = easeOutBackSoft(t);
                    const eAlpha = easeOutQuint(t);
                    const startX = target.x - 300;
                    const x = lerp(startX, target.x, ePos);
                    const y = target.y;
                    const opacity = target.opacity * eAlpha;

                    applyEntryVisual(
                        entry,
                        x, y, opacity, target.sat, target.bri,
                        target.zIndex, target.isBack, target.isActive, targetScale
                    );
                }

                if (t < 1) {
                    stillAnimating = true;
                } else {
                    entry.anim = null;
                }
            }

            if (!stillAnimating && now >= transitionEndTime) {
                transitionEndTime = 0;
                dealCtx = null;
                if (collectCtx) {
                    scrollPos = activeIdx;
                    targetPos = activeIdx;
                    collectCtx = null;
                    document.body.classList.remove('is-collecting');
                    layoutRing(now);
                }
            }
        }

        function computeStaggerDelay(k, count, minStep, maxStep, maxDelay) {
            if (count <= 1) return 0;
            const step = Math.min(maxStep, Math.max(minStep, Math.floor(maxDelay / (count - 1))));
            return Math.min(maxDelay, k * step);
        }

        // 現在表示中カードのドキュメント座標を保存（モード/高さ変更間のFLIP用）
        function snapshotScreenCoords() {
            const stageRect = ringStage.getBoundingClientRect();
            const scrollY = window.scrollY;
            const scrollX = window.scrollX;
            const stageDocCenterY = stageRect.top + scrollY + stageRect.height / 2;
            const stageDocLeft = stageRect.left + scrollX;
            const map = new Map();
            activeEntries.forEach((entry) => {
                map.set(entry.item.code, {
                    docX: stageDocLeft + entry.curX,
                    docY: stageDocCenterY + entry.curY,
                    opacity: entry.curOpacity,
                    sat: entry.curSat,
                    bri: entry.curBri,
                    scale: entry.curScale || 1
                });
            });
            return { stageRect, stageDocLeft, stageDocCenterY, map };
        }

        function getStageDocOrigin() {
            const r = ringStage.getBoundingClientRect();
            return {
                docLeft: r.left + window.scrollX,
                docCenterY: r.top + window.scrollY + r.height / 2
            };
        }

        // =====================================================================
        // 説明一覧（#guides-view）の描画
        // =====================================================================
        function renderGuidesView(pages, withSplat = true) {
            if (!guidesView) return;
            guidesView.innerHTML = '';

            pages.forEach((item, k) => {
                const delay = Math.min(160, k * 14);
                const card = document.createElement('a');
                card.className = 'desc-card guide-grid-card';
                card.setAttribute('data-card', item.category);
                card.href = item.href;
                card.style.setProperty('--splat-delay', `${delay}ms`);

                const inner = document.createElement('div');
                inner.className = 'desc-card-inner';

                const header = document.createElement('header');
                header.className = 'desc-header';

                const icon = document.createElement('img');
                icon.className = 'desc-icon';
                icon.src = item.icon;
                icon.width = 32;
                icon.height = 32;
                icon.alt = '';

                const titles = document.createElement('div');
                titles.className = 'desc-titles';

                const jp = document.createElement('h2');
                jp.className = 'desc-jp';
                jp.textContent = item.jp;

                const en = document.createElement('p');
                en.className = 'desc-en';
                en.textContent = item.en;

                titles.appendChild(jp);
                titles.appendChild(en);
                header.appendChild(icon);
                header.appendChild(titles);

                const body = document.createElement('div');
                body.className = 'desc-body';

                const lead = document.createElement('p');
                lead.className = 'desc-lead';

                const text = document.createElement('p');
                text.className = 'desc-text';

                const isObf = Boolean(item.obfuscated);
                applyTextOrObf(lead, item.desc || item.jp, isObf, OBF_LEAD_MASK);
                applyTextOrObf(text, item.guide || '', isObf, OBF_TEXT_MASK);

                body.appendChild(lead);
                body.appendChild(text);

                const hint = document.createElement('span');
                hint.className = 'guide-card-hint';
                hint.setAttribute('aria-hidden', 'true');
                hint.textContent = '→';

                const openBar = document.createElement('div');
                openBar.className = 'guide-open-bar';
                openBar.setAttribute('aria-hidden', 'true');

                const label = document.createElement('span');
                label.textContent = 'このページを開く';

                const arrow = document.createElement('span');
                arrow.className = 'desc-open-arrow';
                arrow.textContent = '→';

                openBar.appendChild(label);
                openBar.appendChild(arrow);

                inner.appendChild(header);
                inner.appendChild(body);
                card.appendChild(inner);
                card.appendChild(hint);
                card.appendChild(openBar);
                guidesView.appendChild(card);
            });

            guidesView.classList.remove('is-exiting', 'is-entering');
            if (withSplat) {
                void guidesView.offsetWidth;
                guidesView.classList.add('is-entering');
            }
            syncObfuscationLoop();
        }

        // =====================================================================
        // カテゴリーフィルター切替（全3モード対応）
        // =====================================================================
        function switchCategoryFilter(nextFilter, preserveCode) {
            const now = performance.now();

            // 進行中のモード切替タイマーがあれば整理しつつ、現位置を確定
            if (activeEntries.length > 0 && viewMode !== 'guides') {
                layoutRing(now);
            }
            if (exitingEntries.length > 0) {
                exitingEntries.forEach((e) => e.el.remove());
                exitingEntries = [];
            }

            const prevFilter = activeFilter;
            activeFilter = nextFilter;
            syncMascotVisibility();
            filteredPages = activeFilter === 'all'
                ? PAGES.slice()
                : PAGES.filter((p) => p.category === activeFilter);

            const N = filteredPages.length;
            let startIdx = 0;
            if (preserveCode) {
                const found = filteredPages.findIndex((p) => p.code === preserveCode);
                if (found >= 0) startIdx = found;
            }
            targetPos = startIdx;
            scrollPos = startIdx;
            activeIdx = startIdx;

            // 説明一覧モード中ならリストを再描画してビチャッと展開
            if (viewMode === 'guides') {
                if (prevFilter !== nextFilter) {
                    renderGuidesView(filteredPages, true);
                }
                return;
            }

            const prevEntries = activeEntries;
            const prevMap = new Map();
            prevEntries.forEach((entry) => prevMap.set(entry.item.code, entry));

            // 初回生成時
            if (prevEntries.length === 0) {
                ringLayer.innerHTML = '';
                activeEntries = filteredPages.map((item) => {
                    const el = createCardElement(item);
                    ringLayer.appendChild(el);
                    return {
                        item, el,
                        curX: 0, curY: 0, curOpacity: 1, curSat: 1, curBri: 1, curScale: 1,
                        exiting: false, anim: null
                    };
                });
                syncSelectionUI(startIdx);
                layoutRing(now);
                if (viewMode === 'ring') {
                    renderDescCard(filteredPages[startIdx], false);
                }
                return;
            }

            cancelDescPending();
            dealCtx = null;
            collectCtx = null;
            document.body.classList.remove('is-collecting');

            // カード一覧モード中に高さが変わる場合はFLIP補正
            let snap = null;
            let newOrigin = null;
            if (viewMode === 'cards') {
                snap = snapshotScreenCoords();
                const gm = getGridMetrics(N);
                ringStage.style.height = `${gm.stageH}px`;
                newOrigin = getStageDocOrigin();
            }

            const nextCodeSet = new Set(filteredPages.map((p) => p.code));
            const stayList = [];
            const enterList = [];
            const exitList = [];
            const isCards = viewMode === 'cards';
            const ringM = isCards ? null : getRingMetrics();
            const gridM = isCards ? getGridMetrics(N) : null;
            const stageH = isCards ? (ringStage.clientHeight || gridM.stageH) : 0;

            const nextEntries = filteredPages.map((item, i) => {
                const existing = prevMap.get(item.code);
                const target = isCards
                    ? computeGridTarget(i, gridM, stageH)
                    : computeCardTarget(i, scrollPos, N, ringM);

                if (existing) {
                    existing.exiting = false;
                    let fromX = existing.curX;
                    let fromY = existing.curY;
                    let fromScale = existing.curScale || 1;
                    if (snap && newOrigin) {
                        const s = snap.map.get(item.code);
                        if (s) {
                            fromX = s.docX - newOrigin.docLeft;
                            fromY = s.docY - newOrigin.docCenterY;
                            fromScale = s.scale;
                        }
                    }
                    const entry = {
                        item,
                        el: existing.el,
                        curX: fromX,
                        curY: fromY,
                        curOpacity: existing.curOpacity,
                        curSat: existing.curSat,
                        curBri: existing.curBri,
                        curScale: fromScale,
                        exiting: false,
                        anim: null,
                        _targetY: target.y
                    };
                    stayList.push(entry);
                    return entry;
                }

                const el = createCardElement(item);
                el.style.opacity = '0';
                ringLayer.appendChild(el);
                const entry = {
                    item, el,
                    curX: target.x - 300,
                    curY: target.y,
                    curOpacity: 0,
                    curSat: target.sat,
                    curBri: target.bri,
                    curScale: isCards ? gridM.fitScale : ringM.fitScale,
                    exiting: false,
                    anim: null,
                    _targetY: target.y
                };
                enterList.push(entry);
                return entry;
            });

            prevEntries.forEach((entry) => {
                if (!nextCodeSet.has(entry.item.code)) {
                    entry.exiting = true;
                    entry.el.style.pointerEvents = 'none';
                    if (snap && newOrigin) {
                        const s = snap.map.get(entry.item.code);
                        if (s) {
                            entry.curX = s.docX - newOrigin.docLeft;
                            entry.curY = s.docY - newOrigin.docCenterY;
                            entry.curScale = s.scale;
                        }
                    }
                    exitList.push(entry);
                }
            });

            exitList.sort((a, b) => a.curY - b.curY);
            enterList.sort((a, b) => a._targetY - b._targetY);

            const pattern = stayList.length === 0
                ? 'replace'
                : (exitList.length > 0 ? 'narrow' : 'expand');

            let maxEnd = now;

            if (pattern === 'narrow') {
                exitList.forEach((entry, k) => {
                    const delay = computeStaggerDelay(k, exitList.length, 24, 30, 220);
                    const duration = 340;
                    entry.anim = {
                        mode: 'exit',
                        startTime: now,
                        delay,
                        duration,
                        fromX: entry.curX,
                        fromY: entry.curY,
                        fromOpacity: entry.curOpacity,
                        fromSat: entry.curSat,
                        fromBri: entry.curBri,
                        scale: entry.curScale || 1,
                        zIndex: Number(entry.el.style.zIndex || 50)
                    };
                    maxEnd = Math.max(maxEnd, now + delay + duration);
                });
                stayList.forEach((entry) => {
                    const delay = 280;
                    const duration = 420;
                    entry.anim = {
                        mode: 'stay',
                        startTime: now,
                        delay,
                        duration,
                        fromX: entry.curX,
                        fromY: entry.curY,
                        fromOpacity: entry.curOpacity,
                        fromSat: entry.curSat,
                        fromBri: entry.curBri,
                        fromScale: entry.curScale || 1
                    };
                    maxEnd = Math.max(maxEnd, now + delay + duration);
                });
            } else if (pattern === 'expand') {
                stayList.forEach((entry) => {
                    const delay = 0;
                    const duration = 380;
                    entry.anim = {
                        mode: 'stay',
                        startTime: now,
                        delay,
                        duration,
                        fromX: entry.curX,
                        fromY: entry.curY,
                        fromOpacity: entry.curOpacity,
                        fromSat: entry.curSat,
                        fromBri: entry.curBri,
                        fromScale: entry.curScale || 1
                    };
                    maxEnd = Math.max(maxEnd, now + delay + duration);
                });
                enterList.forEach((entry, k) => {
                    const delay = 180 + computeStaggerDelay(k, enterList.length, 24, 30, 260);
                    const duration = 420;
                    entry.anim = {
                        mode: 'enter',
                        startTime: now,
                        delay,
                        duration
                    };
                    maxEnd = Math.max(maxEnd, now + delay + duration);
                });
            } else {
                let maxExitOffset = 0;
                exitList.forEach((entry, k) => {
                    const delay = computeStaggerDelay(k, exitList.length, 24, 30, 220);
                    const duration = 340;
                    maxExitOffset = Math.max(maxExitOffset, delay + duration);
                    entry.anim = {
                        mode: 'exit',
                        startTime: now,
                        delay,
                        duration,
                        fromX: entry.curX,
                        fromY: entry.curY,
                        fromOpacity: entry.curOpacity,
                        fromSat: entry.curSat,
                        fromBri: entry.curBri,
                        scale: entry.curScale || 1,
                        zIndex: Number(entry.el.style.zIndex || 50)
                    };
                    maxEnd = Math.max(maxEnd, now + delay + duration);
                });
                const enterStartOffset = maxExitOffset + 70;
                enterList.forEach((entry, k) => {
                    const delay = enterStartOffset + computeStaggerDelay(k, enterList.length, 26, 32, 260);
                    const duration = 420;
                    entry.anim = {
                        mode: 'enter',
                        startTime: now,
                        delay,
                        duration
                    };
                    maxEnd = Math.max(maxEnd, now + delay + duration);
                });
            }

            activeEntries = nextEntries;
            exitingEntries = exitList;
            transitionEndTime = maxEnd + 20;

            syncSelectionUI(startIdx);
            layoutRing(now);
        }

        // =====================================================================
        // 3モード切替（全6通りの遷移を滑らかに制御）
        // =====================================================================
        function syncModeTabButtons(mode) {
            modeBtns.forEach((btn) => {
                const isActive = btn.getAttribute('data-view-mode') === mode;
                btn.classList.toggle('is-active', isActive);
                btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
            });
        }

        function setSidePanelsHidden(hidden) {
            if (connectorLines) connectorLines.classList.toggle('is-panel-hidden', hidden);
            if (descCard) descCard.classList.toggle('is-panel-hidden', hidden);
        }

        function rebuildEntriesForCurrentFilter() {
            ringLayer.innerHTML = '';
            exitingEntries = [];
            activeEntries = filteredPages.map((item) => {
                const el = createCardElement(item);
                el.style.opacity = '0';
                ringLayer.appendChild(el);
                return {
                    item, el,
                    curX: -300, curY: 0, curOpacity: 0, curSat: 1, curBri: 1, curScale: 1,
                    exiting: false, anim: null
                };
            });
        }

        function switchViewMode(nextMode) {
            if (nextMode === viewMode) return;

            const prevMode = viewMode;
            const now = performance.now();

            clearModeTimers();
            cancelDescPending();
            dragging = false;
            ringStage.classList.remove('is-dragging');
            isWheeling = false;
            isKeying = false;

            // 現在アニメーション中の状態を確定
            if (prevMode !== 'guides' && activeEntries.length > 0) {
                layoutRing(now);
            }
            if (exitingEntries.length > 0) {
                exitingEntries.forEach((e) => e.el.remove());
                exitingEntries = [];
            }
            dealCtx = null;
            collectCtx = null;
            document.body.classList.remove('is-collecting');

            viewMode = nextMode;
            syncModeTabButtons(nextMode);
            syncObfuscationLoop();

            const N = filteredPages.length;

            // -----------------------------------------------------------------
            // 1. ring → cards（パネル160msフェードアウト → 回転しながら1枚ずつ配る）
            // -----------------------------------------------------------------
            if (prevMode === 'ring' && nextMode === 'cards') {
                setSidePanelsHidden(true);

                addModeTimer(() => {
                    const tNow = performance.now();
                    if (activeEntries.length > 0) layoutRing(tNow);

                    const prevMetrics = getRingMetrics();
                    const prevSnap = snapshotScreenCoords();
                    const dealStartIdx = activeIdx;

                    // cards レイアウトを適用し、新座標系との差分を計算
                    document.body.setAttribute('data-view-mode', 'cards');
                    selectorMain.hidden = false;
                    guidesView.hidden = true;
                    setSidePanelsHidden(false);

                    const gm = getGridMetrics(N);
                    ringStage.style.height = `${gm.stageH}px`;
                    const nextOrigin = getStageDocOrigin();

                    const offsetX = prevSnap.stageDocLeft - nextOrigin.docLeft;
                    const offsetY = prevSnap.stageDocCenterY - nextOrigin.docCenterY;

                    // 元のリング位置を維持したまま時計回り配出オーダーを作成
                    const stepMs = N <= 6 ? 50 : Math.max(24, Math.min(34, Math.round(620 / N)));
                    const duration = 300;
                    const orderIdxByItem = new Map();
                    for (let k = 0; k < N; k++) {
                        orderIdxByItem.set(mod(dealStartIdx + k, N), k);
                    }

                    dealCtx = {
                        startTime: tNow,
                        startPos: scrollPos,
                        stepMs,
                        metrics: prevMetrics,
                        offsetX,
                        offsetY,
                        N
                    };

                    let maxEnd = tNow;
                    activeEntries.forEach((entry, i) => {
                        const k = orderIdxByItem.get(i) ?? i;
                        const dealTime = tNow + (N <= 1 ? 0 : k * stepMs);
                        const s = prevSnap.map.get(entry.item.code);
                        if (s) {
                            entry.curX = s.docX - nextOrigin.docLeft;
                            entry.curY = s.docY - nextOrigin.docCenterY;
                        }
                        entry.anim = {
                            mode: 'deal',
                            dealTime,
                            duration,
                            launched: false
                        };
                        maxEnd = Math.max(maxEnd, dealTime + duration);
                    });

                    transitionEndTime = maxEnd + 20;
                    layoutRing(tNow);
                }, 160);
                return;
            }

            // -----------------------------------------------------------------
            // 2. cards → ring（ring → cards の逆回転回収 → 終盤にパネルフェードイン）
            // -----------------------------------------------------------------
            if (prevMode === 'cards' && nextMode === 'ring') {
                const snap = snapshotScreenCoords();

                if (window.scrollY > 0) {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }

                document.body.setAttribute('data-view-mode', 'ring');
                document.body.classList.add('is-collecting');
                selectorMain.hidden = false;
                guidesView.hidden = true;
                ringStage.style.height = '';
                setSidePanelsHidden(true);

                // 戻り先リングの中心位置に選択中カードを整えておく
                targetPos = activeIdx;
                scrollPos = activeIdx;
                const currentItem = filteredPages[activeIdx];
                if (currentItem) {
                    renderDescCard(currentItem, false);
                    if (connectorLines) connectorLines.setAttribute('data-card', currentItem.category);
                }
                syncObfuscationLoop();

                const rm = getRingMetrics();
                const stepMs = N <= 6 ? 50 : Math.max(24, Math.min(34, Math.round(620 / N)));
                const duration = 300;
                const collectOrderByIdx = new Map();
                for (let r = 0; r < N; r++) {
                    collectOrderByIdx.set(mod(activeIdx + (N - 1 - r), N), r);
                }

                collectCtx = {
                    startTime: now,
                    startPos: activeIdx + Math.max(0, N - 1),
                    stepMs,
                    metrics: rm,
                    N
                };

                const nextOrigin = getStageDocOrigin();
                let maxEnd = now;

                activeEntries.forEach((entry, i) => {
                    const s = snap.map.get(entry.item.code);
                    if (s) {
                        entry.curX = s.docX - nextOrigin.docLeft;
                        entry.curY = s.docY - nextOrigin.docCenterY;
                        entry.curOpacity = s.opacity;
                        entry.curSat = s.sat;
                        entry.curBri = s.bri;
                        entry.curScale = s.scale;
                    }
                    const r = collectOrderByIdx.get(i) ?? 0;
                    const collectTime = now + (N <= 1 ? 0 : r * stepMs);
                    entry.anim = {
                        mode: 'collect',
                        collectTime,
                        duration,
                        fromX: entry.curX,
                        fromY: entry.curY,
                        fromScale: entry.curScale || 1
                    };
                    maxEnd = Math.max(maxEnd, collectTime + duration);
                });

                transitionEndTime = maxEnd;
                layoutRing(now);

                const panelShowDelay = Math.max(180, Math.max(0, N - 1) * stepMs + 140);
                addModeTimer(() => {
                    setSidePanelsHidden(false);
                    updateConnectorLines();
                }, panelShowDelay);
                return;
            }

            // -----------------------------------------------------------------
            // 3. ring → guides（全カード左へ抜き取り → 50msの間 → 説明一覧ビチャッと展開）
            // -----------------------------------------------------------------
            if (prevMode === 'ring' && nextMode === 'guides') {
                setSidePanelsHidden(true);

                // 現リングカードを左 -300px へ抜き取り
                const sorted = activeEntries.slice().sort((a, b) => a.curY - b.curY);
                let maxExitOffset = 0;
                sorted.forEach((entry, k) => {
                    const delay = computeStaggerDelay(k, sorted.length, 18, 22, 180);
                    const duration = 280;
                    maxExitOffset = Math.max(maxExitOffset, delay + duration);
                    entry.exiting = true;
                    entry.el.style.pointerEvents = 'none';
                    entry.anim = {
                        mode: 'exit',
                        startTime: now,
                        delay,
                        duration,
                        fromX: entry.curX,
                        fromY: entry.curY,
                        fromOpacity: entry.curOpacity,
                        fromSat: entry.curSat,
                        fromBri: entry.curBri,
                        scale: entry.curScale || 1,
                        zIndex: Number(entry.el.style.zIndex || 50)
                    };
                });

                exitingEntries = sorted;
                activeEntries = [];
                transitionEndTime = now + maxExitOffset + 20;
                layoutRing(now);

                addModeTimer(() => {
                    if (exitingEntries.length > 0) {
                        exitingEntries.forEach((e) => e.el.remove());
                        exitingEntries = [];
                    }
                    document.body.setAttribute('data-view-mode', 'guides');
                    selectorMain.hidden = true;
                    setSidePanelsHidden(false);
                    guidesView.hidden = false;
                    renderGuidesView(filteredPages, true);
                }, maxExitOffset + 50);
                return;
            }

            // -----------------------------------------------------------------
            // 4. cards → guides（グリッドカードを左へ収納 → 50msの間 → 説明一覧展開）
            // -----------------------------------------------------------------
            if (prevMode === 'cards' && nextMode === 'guides') {
                const sorted = activeEntries.slice().sort((a, b) => a.curY - b.curY);
                let maxExitOffset = 0;
                sorted.forEach((entry, k) => {
                    const delay = computeStaggerDelay(k, sorted.length, 16, 20, 180);
                    const duration = 260;
                    maxExitOffset = Math.max(maxExitOffset, delay + duration);
                    entry.exiting = true;
                    entry.el.style.pointerEvents = 'none';
                    entry.anim = {
                        mode: 'exit',
                        startTime: now,
                        delay,
                        duration,
                        fromX: entry.curX,
                        fromY: entry.curY,
                        fromOpacity: entry.curOpacity,
                        fromSat: entry.curSat,
                        fromBri: entry.curBri,
                        scale: entry.curScale || 1,
                        zIndex: Number(entry.el.style.zIndex || 20)
                    };
                });

                exitingEntries = sorted;
                activeEntries = [];
                transitionEndTime = now + maxExitOffset + 20;
                layoutRing(now);

                addModeTimer(() => {
                    if (exitingEntries.length > 0) {
                        exitingEntries.forEach((e) => e.el.remove());
                        exitingEntries = [];
                    }
                    if (window.scrollY > 0) {
                        window.scrollTo({ top: 0, behavior: 'auto' });
                    }
                    document.body.setAttribute('data-view-mode', 'guides');
                    selectorMain.hidden = true;
                    ringStage.style.height = '';
                    guidesView.hidden = false;
                    renderGuidesView(filteredPages, true);
                }, maxExitOffset + 50);
                return;
            }

            // -----------------------------------------------------------------
            // 5. guides → ring（説明一覧160ms退場 → スクロール復帰 → 全カード左から差し込み）
            // -----------------------------------------------------------------
            if (prevMode === 'guides' && nextMode === 'ring') {
                guidesView.classList.remove('is-entering');
                guidesView.classList.add('is-exiting');

                addModeTimer(() => {
                    const tNow = performance.now();
                    if (window.scrollY > 0) {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                    }

                    guidesView.hidden = true;
                    guidesView.classList.remove('is-exiting');

                    document.body.setAttribute('data-view-mode', 'ring');
                    selectorMain.hidden = false;
                    ringStage.style.height = '';
                    setSidePanelsHidden(true);

                    targetPos = activeIdx;
                    scrollPos = activeIdx;
                    const currentItem = filteredPages[activeIdx];
                    if (currentItem) {
                        renderDescCard(currentItem, false);
                        if (connectorLines) connectorLines.setAttribute('data-card', currentItem.category);
                    }
                    syncObfuscationLoop();

                    rebuildEntriesForCurrentFilter();
                    const rm = getRingMetrics();
                    const targets = activeEntries.map((entry, i) => ({
                        entry,
                        target: computeCardTarget(i, scrollPos, N, rm)
                    }));
                    const sortedTargets = targets.slice().sort((a, b) => a.target.y - b.target.y);

                    let maxEnterOffset = 0;
                    sortedTargets.forEach(({ entry }, k) => {
                        const delay = computeStaggerDelay(k, sortedTargets.length, 24, 30, 240);
                        const duration = 400;
                        maxEnterOffset = Math.max(maxEnterOffset, delay + duration);
                        entry.anim = {
                            mode: 'enter',
                            startTime: tNow,
                            delay,
                            duration
                        };
                    });

                    transitionEndTime = tNow + maxEnterOffset + 20;
                    layoutRing(tNow);

                    addModeTimer(() => {
                        setSidePanelsHidden(false);
                        updateConnectorLines();
                    }, Math.max(120, maxEnterOffset - 120));
                }, 160);
                return;
            }

            // -----------------------------------------------------------------
            // 6. guides → cards（説明一覧160ms退場 → カード一覧左から差し込み）
            // -----------------------------------------------------------------
            if (prevMode === 'guides' && nextMode === 'cards') {
                guidesView.classList.remove('is-entering');
                guidesView.classList.add('is-exiting');

                addModeTimer(() => {
                    const tNow = performance.now();
                    if (window.scrollY > 0) {
                        window.scrollTo({ top: 0, behavior: 'auto' });
                    }

                    guidesView.hidden = true;
                    guidesView.classList.remove('is-exiting');

                    document.body.setAttribute('data-view-mode', 'cards');
                    selectorMain.hidden = false;
                    setSidePanelsHidden(false);

                    const gm = getGridMetrics(N);
                    ringStage.style.height = `${gm.stageH}px`;

                    rebuildEntriesForCurrentFilter();
                    const stageH = ringStage.clientHeight || gm.stageH;
                    const targets = activeEntries.map((entry, i) => ({
                        entry,
                        target: computeGridTarget(i, gm, stageH)
                    }));
                    const sortedTargets = targets.slice().sort((a, b) => a.target.y - b.target.y);

                    let maxEnterOffset = 0;
                    sortedTargets.forEach(({ entry }, k) => {
                        const delay = computeStaggerDelay(k, sortedTargets.length, 16, 22, 220);
                        const duration = 360;
                        maxEnterOffset = Math.max(maxEnterOffset, delay + duration);
                        entry.anim = {
                            mode: 'enter',
                            startTime: tNow,
                            delay,
                            duration
                        };
                    });

                    transitionEndTime = tNow + maxEnterOffset + 20;
                    layoutRing(tNow);
                }, 160);
            }
        }

        // =====================================================================
        // リング回転・rAF ループ・入力イベント
        // =====================================================================
        function rotateBy(step) {
            const N = filteredPages.length;
            if (viewMode !== 'ring' || N <= 1) return;
            cancelDescPending();
            targetPos = Math.round(targetPos) + step;
            syncSelectionUI(Math.round(targetPos));
        }

        function rotateToIndex(idx) {
            const N = filteredPages.length;
            if (viewMode !== 'ring' || N <= 1) return;
            cancelDescPending();
            const currentInt = Math.round(scrollPos);
            const delta = wrapDelta(idx - currentInt, N);
            targetPos = currentInt + delta;
            syncSelectionUI(idx);
        }

        function tickRing(now) {
            let needsLayout = transitionEndTime > 0 || exitingEntries.length > 0 || dealCtx !== null || collectCtx !== null;

            if (viewMode === 'ring' && !dragging) {
                const diff = targetPos - scrollPos;
                if (Math.abs(diff) > 0.001) {
                    scrollPos += diff * 0.18;
                    if (Math.abs(targetPos - scrollPos) < 0.0015) {
                        scrollPos = targetPos;
                    }
                    needsLayout = true;
                }
            }

            if (needsLayout) {
                layoutRing(now);
            }

            if (isRingSettled()) {
                scheduleDescUpdate();
            } else {
                cancelDescPending();
            }

            requestAnimationFrame(tickRing);
        }
        requestAnimationFrame(tickRing);

        // ホイール操作（リングモード以外はブラウザ標準スクロールを通す）
        ringStage.addEventListener('wheel', (e) => {
            if (viewMode !== 'ring') return;
            e.preventDefault();
            const N = filteredPages.length;
            if (N <= 1) return;

            isWheeling = true;
            cancelDescPending();
            clearTimeout(wheelIdleTimer);
            wheelIdleTimer = setTimeout(() => {
                isWheeling = false;
                scheduleDescUpdate();
            }, 90);

            if (Math.abs(e.deltaY) >= 45 && Math.abs(wheelAccum) < 10) {
                rotateBy(e.deltaY > 0 ? 1 : -1);
                wheelAccum = 0;
            } else {
                wheelAccum += e.deltaY;
                const stepThreshold = 48;
                while (Math.abs(wheelAccum) >= stepThreshold) {
                    const dir = wheelAccum > 0 ? 1 : -1;
                    rotateBy(dir);
                    wheelAccum -= dir * stepThreshold;
                }
            }

            clearTimeout(snapTimer);
            snapTimer = setTimeout(() => {
                wheelAccum = 0;
                targetPos = Math.round(targetPos);
            }, 120);
        }, { passive: false });

        // ドラッグ／タッチスワイプ操作（リングモード専用）
        ringStage.addEventListener('pointerdown', (e) => {
            if (viewMode !== 'ring' || e.button !== 0 || filteredPages.length <= 1) return;
            dragging = true;
            cancelDescPending();
            dragPointerId = e.pointerId;
            capturedPointer = false;
            dragStartY = e.clientY;
            dragStartPos = scrollPos;
            dragMoved = 0;
            suppressClick = false;
            ringStage.classList.add('is-dragging');
        });

        ringStage.addEventListener('pointermove', (e) => {
            if (!dragging || e.pointerId !== dragPointerId) return;
            const dy = e.clientY - dragStartY;
            dragMoved = Math.max(dragMoved, Math.abs(dy));
            if (dragMoved > DRAG_THRESHOLD) {
                if (!capturedPointer) {
                    capturedPointer = true;
                    try { ringStage.setPointerCapture(e.pointerId); } catch (_) {}
                }
                cancelDescPending();
                const nextPos = dragStartPos - dy / 58;
                scrollPos = nextPos;
                targetPos = nextPos;
                layoutRing(performance.now());
            }
        });

        function endDrag(e) {
            if (!dragging) return;
            dragging = false;
            ringStage.classList.remove('is-dragging');
            if (dragMoved > DRAG_THRESHOLD) {
                suppressClick = true;
                setTimeout(() => { suppressClick = false; }, 60);
                targetPos = Math.round(scrollPos);
                syncSelectionUI(Math.round(targetPos));
            }
            if (capturedPointer && e && ringStage.hasPointerCapture(e.pointerId)) {
                try { ringStage.releasePointerCapture(e.pointerId); } catch (_) {}
            }
            capturedPointer = false;
            dragPointerId = null;
            scheduleDescUpdate();
        }
        ringStage.addEventListener('pointerup', endDrag);
        ringStage.addEventListener('pointercancel', endDrag);
        ringStage.addEventListener('dragstart', (e) => e.preventDefault());

        // キーボード操作（リングモード専用：↑↓ / Enter）
        document.addEventListener('keydown', (e) => {
            if (viewMode !== 'ring') return;
            const tag = document.activeElement ? document.activeElement.tagName : '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault();
                isKeying = true;
                cancelDescPending();
                clearTimeout(keyIdleTimer);
                keyIdleTimer = setTimeout(() => {
                    isKeying = false;
                    scheduleDescUpdate();
                }, 80);
                rotateBy(e.key === 'ArrowUp' ? -1 : 1);
            } else if (e.key === 'Enter') {
                const activeEl = document.activeElement;
                if (activeEl && activeEl.classList.contains('ring-card')) {
                    e.preventDefault();
                    const focusedEntry = activeEntries.find((entry) => entry.el === activeEl);
                    const focusedIdx = focusedEntry ? activeEntries.indexOf(focusedEntry) : -1;
                    if (focusedIdx >= 0 && focusedIdx !== activeIdx) {
                        rotateToIndex(focusedIdx);
                        return;
                    }
                    const item = filteredPages[activeIdx];
                    if (item) window.location.href = item.href;
                    return;
                }
                if (activeEl && (activeEl.tagName === 'BUTTON' || activeEl.tagName === 'A' || activeEl.tagName === 'SUMMARY')) {
                    if (activeEl !== ringStage) return;
                }
                e.preventDefault();
                const item = filteredPages[activeIdx];
                if (item) window.location.href = item.href;
            }
        });

        // 3モード切替タブ
        modeBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                const nextMode = btn.getAttribute('data-view-mode');
                if (!nextMode || nextMode === viewMode) return;
                switchViewMode(nextMode);
            });
        });

        // カテゴリータブ切替
        filterBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                const nextFilter = btn.getAttribute('data-filter');
                if (nextFilter === activeFilter) return;
                const currentCode = filteredPages[activeIdx] ? filteredPages[activeIdx].code : null;
                filterBtns.forEach((b) => {
                    const isActive = b === btn;
                    b.classList.toggle('is-active', isActive);
                    b.setAttribute('aria-selected', isActive ? 'true' : 'false');
                });
                switchCategoryFilter(nextFilter, currentCode);
            });
        });

        // =====================================================================
        // てのくんアバター（ALL時のみ説明カード上に表示・クリックでﾌﾟﾋﾟ＋ハート）
        // =====================================================================
        function syncMascotVisibility() {
            if (!descMascot) return;
            const hide = activeFilter !== 'all';
            descMascot.classList.toggle('is-hidden', hide);
            descMascot.setAttribute('aria-hidden', hide ? 'true' : 'false');
            descMascot.tabIndex = hide ? -1 : 0;
        }

        function initMascot() {
            if (!descMascot) return;
            const pupi = new Audio('/sounds/pupi.mp3');
            const HEART_TYPES = [
                { src: '/images/particle/heart_l.png', w: 11, h: 10 },
                { src: '/images/particle/heart_m.png', w: 7, h: 6 },
                { src: '/images/particle/heart_s.png', w: 5, h: 4 }
            ];

            let heartLayer = null;
            let hearts = [];
            let heartsRunning = false;
            let lastHeart = 0;

            function stepHearts(now) {
                const dt = Math.min(0.05, (now - lastHeart) / 1000);
                lastHeart = now;
                hearts = hearts.filter((p) => {
                    p.age += dt;
                    if (p.age >= p.life) {
                        p.el.remove();
                        return false;
                    }
                    p.x += p.vx * dt;
                    p.y += p.vy * dt;
                    const t = p.age / p.life;
                    const alpha = t < 0.25 ? 1 : Math.max(0, 1 - (t - 0.25) / 0.75);
                    p.el.style.opacity = alpha.toFixed(3);
                    p.el.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0)`;
                    return true;
                });
                if (hearts.length) {
                    requestAnimationFrame(stepHearts);
                } else {
                    heartsRunning = false;
                }
            }

            function burstHearts() {
                if (!heartLayer) {
                    heartLayer = document.createElement('div');
                    heartLayer.id = 'home-hearts';
                    document.body.appendChild(heartLayer);
                }
                const r = descMascot.getBoundingClientRect();
                const ox = r.left + 46;
                const oy = r.top + 14;
                const count = 2 + Math.floor(Math.random() * 3);

                for (let i = 0; i < count; i++) {
                    const kind = HEART_TYPES[Math.floor(Math.random() * HEART_TYPES.length)];
                    const el = new Image(kind.w, kind.h);
                    el.src = kind.src;
                    el.alt = '';
                    heartLayer.appendChild(el);
                    hearts.push({
                        el,
                        x: ox - kind.w / 2 + (Math.random() * 26 - 13),
                        y: oy - kind.h / 2 + (Math.random() * 8 - 4),
                        vx: Math.random() * 56 - 28,
                        vy: -(55 + Math.random() * 40),
                        age: 0,
                        life: 0.65 + Math.random() * 0.20
                    });
                }

                if (!heartsRunning) {
                    heartsRunning = true;
                    lastHeart = performance.now();
                    requestAnimationFrame(stepHearts);
                }
            }

            descMascot.addEventListener('click', () => {
                if (activeFilter !== 'all') return;
                try {
                    pupi.currentTime = 0;
                    pupi.play().catch(() => {});
                } catch (_) {}
                descMascot.classList.remove('is-boing');
                void descMascot.offsetWidth;
                descMascot.classList.add('is-boing');
                burstHearts();
            });
        }

        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(() => {
                if (viewMode === 'ring') {
                    updateConnectorLines();
                } else if (viewMode === 'cards' && transitionEndTime === 0) {
                    const gm = getGridMetrics(filteredPages.length);
                    ringStage.style.height = `${gm.stageH}px`;
                    layoutRing(performance.now());
                }
            });
            if (ringStage) ro.observe(ringStage);
            if (descCard) ro.observe(descCard);
        }

        addEventListener('resize', () => {
            if (viewMode === 'cards' && transitionEndTime === 0) {
                const gm = getGridMetrics(filteredPages.length);
                ringStage.style.height = `${gm.stageH}px`;
            }
            if (viewMode !== 'guides') {
                layoutRing(performance.now());
            }
            if (viewMode === 'ring') {
                updateConnectorLines();
            }
        });

        initMascot();
        syncMascotVisibility();
        switchCategoryFilter('all', null);
        updateConnectorLines();
    }

    initDirectory();
})();
