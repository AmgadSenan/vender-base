import {
    Component,
    onMounted,
    onPatched,
    onWillDestroy,
    proxy,
    signal,
    useEffect,
    useListener,
    usePlugin,
    useScope,
} from "@odoo/owl";
import { DebugModePlugin } from "@web/core/debug_mode_plugin";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownGroup } from "@web/core/dropdown/dropdown_group";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { OfflinePlugin } from "@web/core/offline/offline_plugin";
import { registry } from "@web/core/registry";
import { router, routerBus } from "@web/core/browser/router";
import { _t } from "@web/core/l10n/translation";
import { Transition } from "@web/core/transition";
import { ErrorHandler } from "@web/core/utils/components";
import { useService } from "@web/core/utils/hooks";
import { debounce } from "@web/core/utils/timing";
import { render } from "@web/owl2/utils";

function isVenderBackendRoute(path) {
    return path === "/odoo" || path.startsWith("/odoo/") || path === "/vender" || path.startsWith("/vender/");
}

function isVenderCanonicalShell() {
    const path = window.location.pathname;
    return path === "/vender" || path.startsWith("/vender/");
}

const HOME_XMLID = "web.menu_home";
const STORAGE_KEY = "vender.sidebar_collapsed";

// Stable, UI-only icons for root application sections, not a copy of menu
// data or access rules. Odoo's own webIconData/webIcon always has priority.
// Each XML ID below was verified against the isolated Odoo 20 clone.
// New/custom menus use the neutral 'section' icon rather than a language-
// dependent monogram or an empty marker.
const SECTION_ICON_SHAPES = Object.freeze({
    section: "M4 5h16v14H4zM8 9h8M8 13h5",
    discussion: "M4 5h16v12H9l-5 4V5zM8 9h8M8 13h5",
    integration: "M7 3v4H3v5h4v5h5v4h5v-4h4v-5h-4V7h-5V3H7z",
    channels: "M5 8h14M4 16h14M9 3 6 21M17 3l-3 18",
    calls: "M7 3h4l1 5-3 2c1 2 3 4 5 5l2-3 5 1v4a3 3 0 0 1-3 3C10 19 5 13 4 6a3 3 0 0 1 3-3z",
    people: "M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM19 8a3 3 0 0 1 0 6M20 21v-2a4 4 0 0 0-3-4",
    orders: "M8 5h2V3h4v2h2M8 5H5v16h14V5h-3M10 5v2h4V5M8 12h8M8 16h8",
    products: "M12 3 21 8 12 13 3 8 12 3ZM3 8v9l9 5 9-5V8M12 13v9",
    reporting: "M4 20v-7h4v7M10 20V9h4v11M16 20V4h4v16M3 21h18",
    settings: "M4 7h16M4 13h16M4 19h16M9 4v6M15 10v6M11 16v6",
    marketplaces: "M3 10h18l-2-7H5l-2 7ZM4 10v11h16V10M9 21v-7h6v7M3 10c0 3 4 3 5 0m0 0c0 3 4 3 5 0m0 0c0 3 4 3 5 0",
    dashboard: "M3 3h8v8H3zM14 3h7v5h-7zM14 11h7v10h-7zM3 14h8v7H3z",
    checkout: "M4 5h16v11H4zM7 9h5M7 12h9M8 20h8M12 16v4",
    vendors: "M3 7h12v11H3zM15 11h4l3 4v3h-7M7 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
    accounting: "M4 3h16v18H4zM8 7h8M8 11h2M13 11h3M8 15h2M13 15h3M8 18h8",
    review: "M12 2 20 6v6c0 5-3 8-8 10-5-2-8-5-8-10V6l8-4ZM8 12l3 3 5-6",
    tracking: "M12 3v3M12 18v3M3 12h3M18 12h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 10v4",
    packages: "M3 7 12 3l9 4v10l-9 4-9-4V7ZM3 7l9 5 9-5M12 12v9M7 5l9 5",
    locations: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
    links: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
    campaign: "M3 11 21 4l-7 17-3-7-8-3ZM11 14l5-5",
    apps: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    refresh: "M20 7V3l-4 4h4A8 8 0 0 0 5 8M4 17v4l4-4H4a8 8 0 0 0 15-1",
    import: "M12 3v12M7 10l5 5 5-5M4 17v4h16v-4",
    modules: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16 13v7M13 16h7",
    translation: "M3 6h12M9 3v3M5 9c1 4 4 7 8 9M13 9c-1 4-4 7-8 9M15 13l4 8M17 17h5",
    companies: "M3 21V4h12v17M15 9h6v12M7 8h4M7 12h4M7 16h4M2 21h20",
    shortcuts: "M6 3h12v19l-6-4-6 4V3z",
    technical: "M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
});

// Per-section semantics are keyed by immutable menu XML IDs, never by
// translated labels. This mapping is visual only; the native menu service
// continues to decide visibility, selection, and permissions.
const SECTION_ICON_BY_XMLID = Object.freeze({
    "mail.discuss_channel_integrations_menu": "integration",
    "mail.main_menu_discuss": "discussion",
    "mail.menu_channel": "channels",
    "mail.discuss_call_history_menu": "calls",
    "mail.menu_configuration": "settings",
    "contacts.res_partner_menu_contacts": "people",
    "contacts.res_partner_menu_config": "settings",
    "sale.sale_order_menu": "orders",
    "sale.product_menu_catalog": "products",
    "sale.menu_sale_marketplaces": "marketplaces",
    "sale.menu_sale_report": "reporting",
    "sale.menu_sale_config": "settings",
    "spreadsheet_dashboard.spreadsheet_dashboard_menu_dashboard": "dashboard",
    "board.menu_board_my_dash": "dashboard",
    "spreadsheet_dashboard.spreadsheet_dashboard_menu_configuration": "settings",
    "point_of_sale.menu_pos_dashboard": "dashboard",
    "point_of_sale.menu_point_of_sale": "checkout",
    "point_of_sale.pos_config_menu_catalog": "products",
    "point_of_sale.menu_point_rep": "reporting",
    "point_of_sale.menu_point_config_product": "settings",
    "account.menu_board_journal_1": "dashboard",
    "account.menu_finance_receivables": "people",
    "account.menu_finance_payables": "vendors",
    "account.menu_finance_entries": "accounting",
    "account.account_audit_menu": "review",
    "account.menu_finance_reports": "reporting",
    "account.menu_finance_configuration": "settings",
    "purchase.menu_procurement_management": "orders",
    "purchase.menu_purchase_products": "products",
    "purchase.purchase_report_main": "reporting",
    "purchase.menu_purchase_config": "settings",
    "link_tracker.link_tracker_menu_main": "links",
    "utm.marketing_utm": "campaign",
    "base.menu_apps": "apps",
    "base.menu_view_base_module_update": "refresh",
    "base.menu_view_base_module_upgrade": "modules",
    "base_import_module.menu_view_base_module_import": "import",
    "base_setup.menu_config": "settings",
    "base.menu_users": "companies",
    "base.menu_translation": "translation",
    "base.menu_config": "settings",
    "base.menu_administration_shortcut": "shortcuts",
    "base.menu_custom": "technical",
});


const systrayRegistry = registry.category("systray");

const getBoundingClientRect = Element.prototype.getBoundingClientRect;

const SWIPE_ACTIVATION_THRESHOLD = 100;

export class MenuDropdown extends Dropdown {}

export class NavBar extends Component {
    static template = "web.NavBar";
    static components = {
        Dropdown,
        DropdownItem,
        DropdownGroup,
        MenuDropdown,
        ErrorHandler,
        Transition,
    };
    root = signal.ref();
    appSubMenus = signal.ref();
    menuApps = signal.ref();

    debugMode = usePlugin(DebugModePlugin);

    scope = useScope();

    setup() {
        this.currentAppSectionsExtra = [];
        this.actionService = useService("action");
        this.menuService = useService("menu");
        this.offlinePlugin = usePlugin(OfflinePlugin);
        this.pwa = useService("pwa");
        const debouncedAdapt = debounce(this.adapt.bind(this), 250);
        onWillDestroy(() => debouncedAdapt.cancel());
        useListener(window, "resize", debouncedAdapt);

        // The sections menu's width shrinks/grows when the breadcrumbs get longer or when
        // a systray item changes size (e.g. the offline item displaying "Working offline").
        let sectionsWidth = null;
        const sectionsObserver = new ResizeObserver(([entry]) => {
            const { inlineSize } = entry.borderBoxSize[0];
            if (inlineSize !== sectionsWidth) {
                sectionsWidth = inlineSize;
                debouncedAdapt();
            }
        });
        useEffect(() => {
            const sectionsMenu = this.appSubMenus();
            if (!sectionsMenu) {
                return;
            }
            // the initial observation notifies the current size: ignore it
            sectionsWidth = getBoundingClientRect.call(sectionsMenu).width;
            sectionsObserver.observe(sectionsMenu);
            return () => sectionsObserver.disconnect();
        });

        let adaptOnNextPatch = false;
        const renderAndAdapt = () => {
            adaptOnNextPatch = true;
            render(this);
        };

        useListener(systrayRegistry, "UPDATE", renderAndAdapt);
        useListener(this.env.bus, "MENUS:APP-CHANGED", renderAndAdapt);

        onMounted(() => {
            adaptOnNextPatch = false;
            this.adapt();
        });
        onPatched(() => {
            if (adaptOnNextPatch) {
                adaptOnNextPatch = false;
                this.adapt();
            }
        });

        this.state = proxy({
            isAllAppsMenuOpened: false,
            isAppMenuSidebarOpened: false,
        });
        this.ui = proxy(useService("ui"));

        let collapsed = false;
        try {
            collapsed = window.localStorage.getItem(STORAGE_KEY) === "1";
        } catch {
            // Browsers which block local storage still get a working sidebar.
        }
        this.venderSidebar = proxy({ collapsed, mobileOpen: false, selectedId: null, expanded: {}, flyoutId: null, flyoutTop: 72 });
        this.venderNavigation = proxy({ trail: [window.location.pathname + window.location.search] });
        useListener(routerBus, "ROUTE_CHANGE", () => this.onVenderRouteChange());
        // Native action changes do not always dispatch ROUTE_CHANGE; Odoo
        // publishes ACTION_MANAGER:UPDATE for the normal in-app workflow.
        useListener(this.env.bus, "ACTION_MANAGER:UPDATE", () => {
            window.requestAnimationFrame(() => this.onVenderRouteChange());
        });
        this.venderSidebarLabels = {
            home: _t("Home"),
            back: _t("Back"),
            sections: _t("Application sections"),
            collapse: _t("Collapse sidebar"),
            expand: _t("Expand sidebar"),
            open: _t("Open navigation"),
            close: _t("Close navigation"),
            messages: _t("Messages"),
            activities: _t("Activities"),
            expandSection: _t("Expand section"),
            collapseSection: _t("Collapse section"),
        };    }

    handleItemError(error, item) {
        // remove the faulty component
        item.isDisplayed = () => false;
        Promise.resolve().then(() => {
            throw error;
        });
    }

    get currentApp() {
        const app = this.menuService.getCurrentApp();
        if (app?.webIcon) {
            const [webIconClass, webIconColor, webIconBg] = app.webIcon.split(",");
            return {
                ...app,
                webIconClass,
                webIconColor,
                webIconBg,
            };
        }
        return app;
    }

    get currentAppSections() {
        return (
            (this.currentApp && this.menuService.getMenuAsTree(this.currentApp.id).childrenTree) ||
            []
        );
    }

    // This dummy setter is only here to prevent conflicts between the
    // Enterprise NavBar extension and the Website NavBar patch.
    set currentAppSections(_) {}

    get isScopedApp() {
        return this.pwa.isScopedApp;
    }

    get systrayItems() {
        return systrayRegistry
            .getEntries()
            .map(([key, value]) => ({ key, ...value }))
            .filter((item) =>
                "isDisplayed" in item ? this.scope.run(() => item.isDisplayed(this.env)) : true
            )
            .reverse();
    }

    // This dummy setter is only here to prevent conflicts between the
    // Enterprise NavBar extension and the Website NavBar patch.
    set systrayItems(_) {}

    /**
     * Adapt will check the available width for the app sections to get displayed.
     * If not enough space is available, it will replace by a "more" menu
     * the least amount of app sections needed trying to fit the width.
     *
     * NB: To compute the widths of the actual app sections, a render needs to be done upfront.
     *     By the end of this method another render may occur depending on the adaptation result.
     */
    async adapt() {
        if (!this.root()) {
            /** @todo do we still need this check? */
            // currently, the promise returned by 'render' is resolved at the end of
            // the rendering even if the component has been destroyed meanwhile, so we
            // may get here and have this.el unset
            return;
        }

        // ------- Initialize -------
        // Get the sectionsMenu
        const sectionsMenu = this.appSubMenus();
        if (!sectionsMenu) {
            // No need to continue adaptations if there is no sections menu.
            return;
        }

        // Save initial state to further check if new render has to be done.
        const initialAppSectionsExtra = this.currentAppSectionsExtra;
        const firstInitialAppSectionExtra = [...initialAppSectionsExtra].shift();
        const initialAppId = firstInitialAppSectionExtra && firstInitialAppSectionExtra.appID;

        // Restore (needed to get offset widths)
        const sections = [
            ...sectionsMenu.querySelectorAll(":scope > *:not(.o_menu_sections_more)"),
        ];
        for (const section of sections) {
            section.classList.remove("d-none");
        }
        this.currentAppSectionsExtra = [];

        // ------- Check overflowing sections -------
        // use getBoundingClientRect to get unrounded values for width in order to avoid rounding problem
        // with offsetWidth.
        const sectionsAvailableWidth = getBoundingClientRect.call(sectionsMenu).width;
        const sectionsTotalWidth = sections.reduce(
            (sum, s) => sum + getBoundingClientRect.call(s).width,
            0
        );
        if (sectionsAvailableWidth < sectionsTotalWidth) {
            // Sections are overflowing
            // Initial width is harcoded to the width the more menu dropdown will take
            let width = 46;
            for (const section of sections) {
                if (sectionsAvailableWidth < width + section.offsetWidth) {
                    // Last sections are overflowing
                    const overflowingSections = sections.slice(sections.indexOf(section));
                    overflowingSections.forEach((s) => {
                        // Hide from normal menu
                        s.classList.add("d-none");
                        // Show inside "more" menu
                        const sectionId =
                            s.dataset.section ||
                            s.querySelector("[data-section]").getAttribute("data-section");
                        const currentAppSection = this.currentAppSections.find(
                            (appSection) => appSection.id.toString() === sectionId
                        );
                        this.currentAppSectionsExtra.push(currentAppSection);
                    });
                    break;
                }
                width += section.offsetWidth;
            }
        }

        // ------- Final rendering -------
        const firstCurrentAppSectionExtra = [...this.currentAppSectionsExtra].shift();
        const currentAppId = firstCurrentAppSectionExtra && firstCurrentAppSectionExtra.appID;
        if (
            initialAppSectionsExtra.length === this.currentAppSectionsExtra.length &&
            initialAppId === currentAppId
        ) {
            // Do not render if more menu items stayed the same.
            return;
        }
        this.render();
    }

    render() {
        render(this);
    }

    onNavBarDropdownItemSelection(menu) {
        if (menu) {
            this.menuService.selectMenu(menu);
        }
    }

    getMenuItemHref(payload) {
        const url = `/odoo/${payload.actionPath || "action-" + payload.actionID}`;
        const mode = this.debugMode.toString();
        if (mode) {
            return `${url}?debug=${mode}`;
        }
        return url;
    }

    _closeAppMenuSidebar() {
        this.state.isAllAppsMenuOpened = false;
        this.state.isAppMenuSidebarOpened = false;
    }
    _openAppMenuSidebar() {
        this.state.isAppMenuSidebarOpened = !this.state.isAppMenuSidebarOpened;
    }

    _isAvailable(menu) {
        return (
            !this.offlinePlugin.isOffline() ||
            !menu.actionID ||
            this.offlinePlugin.isAvailableOffline(menu.actionID)
        );
    }

    onAllAppsBtnClick() {
        this.state.isAllAppsMenuOpened = !this.state.isAllAppsMenuOpened;
    }
    async _onMenuClicked(menu) {
        await this.menuService.selectMenu(menu);
        this._closeAppMenuSidebar();
    }
    _onSwipeStart(ev) {
        this.swipeStartX = ev.changedTouches[0].clientX;
    }
    _onSwipeEnd(ev) {
        if (!this.swipeStartX) {
            return;
        }
        const deltaX = this.swipeStartX - ev.changedTouches[0].clientX;
        if (deltaX < SWIPE_ACTIVATION_THRESHOLD) {
            return;
        }
        this._closeAppMenuSidebar();
        this.swipeStartX = null;
    }
    // Track same-session Odoo route changes rather than relying on the
    // browser's history length (which may include an external login page).
    onVenderRouteChange() {
        const current = window.location.pathname + window.location.search;
        if (!isVenderBackendRoute(window.location.pathname)) {
            this.venderNavigation.trail = [];
            return;
        }
        const trail = this.venderNavigation.trail;
        if (trail.at(-1) === current) {
            return;
        }
        this.venderNavigation.trail =
            trail.length > 1 && trail.at(-2) === current
                ? trail.slice(0, -1)
                : [...trail.slice(-24), current];
    }

    get venderCanGoBack() {
        // Modern browsers expose the same-tab navigation entries, including
        // native Odoo links that do not originate in this sidebar. Never use
        // this to go back to a login screen or a different application.
        const navigation = window.navigation;
        const entries = navigation?.entries?.();
        const index = navigation?.currentEntry?.index ?? -1;
        const previous = index > 0 ? entries?.[index - 1]?.url : null;
        if (previous) {
            const url = new URL(previous);
            return url.origin === window.location.origin &&
                isVenderBackendRoute(url.pathname);
        }
        return this.venderNavigation.trail.length > 1;
    }

    goVenderBack() {
        if (!this.venderCanGoBack) {
            return;
        }
        // Browser back on an Odoo route is handled by Odoo's router and
        // native action stack (including its unsaved-form checks).
        // It is never enabled without a previously observed in-app route.
        // Dismiss the mobile drawer so the destination screen is visible.
        // The native Odoo action/router still performs the actual Back.
        this.closeVenderFlyout();
        this.closeVenderMobileSidebar();
        window.history.back();
    }

    get venderHomeHref() {
        // Canonical Vender navigation is native; keep the Odoo scoped-app fallback.
        return isVenderCanonicalShell() ? "/vender" : router.stateToUrl({});
    }

    get venderHeaderApp() {
        const app = this.currentApp;
        return app?.xmlid === HOME_XMLID ? null : app;
    }

    get venderHomeMenu() {
        return this.menuService.getApps().find((app) => app.xmlid === HOME_XMLID);
    }

    toggleVenderSidebar() {
        this.venderSidebar.collapsed = !this.venderSidebar.collapsed;
        this.venderSidebar.flyoutId = null;
        try {
            window.localStorage.setItem(STORAGE_KEY, this.venderSidebar.collapsed ? "1" : "0");
        } catch {
            // Optional persistence, not a prerequisite for navigation.
        }
    }

    toggleVenderMobileSidebar() {
        this.venderSidebar.mobileOpen = !this.venderSidebar.mobileOpen;
        this.venderSidebar.flyoutId = null;
        // Mobile navigation behaves as a modal drawer: move the keyboard
        // focus inside after Owl applies the open state.
        if (this.venderSidebar.mobileOpen && window.matchMedia("(max-width: 767px)").matches) {
            window.requestAnimationFrame(() => {
                if (this.venderSidebar.mobileOpen) {
                    document.querySelector(".vender_shell_mobile_close")?.focus();
                }
            });
        }
    }

    closeVenderMobileSidebar(restoreFocus = false) {
        this.venderSidebar.mobileOpen = false;
        this.venderSidebar.flyoutId = null;
        // Restore focus only after explicit navigation dismissal. For mail
        // systray actions and route changes, leave native Odoo focus alone.
        if (restoreFocus && window.matchMedia("(max-width: 767px)").matches) {
            window.requestAnimationFrame(() => {
                document.querySelector(".vender_shell_mobile_trigger")?.focus();
            });
        }
    }

    onVenderSystrayClick(event) {
        // In Odoo 20 the mail/activity popup is full-screen on phones.
        // Close our drawer on its native trigger click (which runs first)
        // so users can actually see and interact with the Odoo popup.
        // Do not replace or dispatch native systray actions.
        if (
            this.venderSidebar.mobileOpen &&
            window.matchMedia("(max-width: 767px)").matches &&
            event.currentTarget.classList.contains("is-utility") &&
            event.target.closest("button")
        ) {
            this.closeVenderMobileSidebar();
        }
    }

    onVenderSidebarKeydown(event) {
        if (event.key === "Escape") {
            if (this.venderSidebar.flyoutId !== null) {
                event.stopPropagation();
                this.closeVenderFlyout(true);
                return;
            }
            if (this.venderSidebar.mobileOpen) {
                event.stopPropagation();
                this.closeVenderMobileSidebar(true);
            }
            return;
        }
        if (event.key !== "Tab" || !this.venderSidebar.mobileOpen ||
            !window.matchMedia("(max-width: 767px)").matches) {
            return;
        }
        // Prevent focus from moving into the dimmed background while the
        // mobile drawer is open. Ignore responsive elements hidden by CSS.
        const drawer = event.currentTarget;
        const focusable = [...drawer.querySelectorAll(
            "a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])"
        )].filter((element) => element.getClientRects().length > 0 &&
            window.getComputedStyle(element).visibility !== "hidden");
        if (!focusable.length) {
            return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }

    // Closing on a blank sidebar area must not be confused with a click on
    // a section trigger or an item inside the flyout.
    onVenderSidebarNavigationClick(event) {
        if (this.venderSidebar.flyoutId !== null &&
            !event.target.closest(".vender_shell_group_header, .vender_shell_flyout")) {
            this.closeVenderFlyout();
        }
    }

    // Used only if Odoo provides no native icon for this root section.
    // Unknown/new sections still get a neutral pictogram, not a missing icon.
    venderSectionIconPath(section) {
        const semantic = SECTION_ICON_BY_XMLID[section.xmlid] || "section";
        return SECTION_ICON_SHAPES[semantic];
    }

    venderSectionMonogram(name) {
        const words = (name || "").trim().split(/\s+/u).filter(Boolean);
        return words.slice(0, 2).map((word) => {
            const stem = word.replace(/^ال(?=.)/u, "") || word;
            return [...stem][0] || "";
        }).join("").toLocaleUpperCase();
    }

    venderMenuHref(menu) {
        const href = this.getMenuItemHref(menu);
        // Rewrite only inside an active /vender shell. Without the optional
        // routing addon, native /odoo and /scoped_app links must still work.
        return isVenderCanonicalShell()
            ? href.replace(/^\/odoo(?=\/|\?|#|$)/, "/vender")
            : href;
    }

    get venderSelectedMenuId() {
        // Odoo does not expose a separate "selected menu" API. Identify the
        // nearest permitted menu from the canonical Odoo action path so direct
        // links and reloads open the correct ancestor group.
        const path = window.location.pathname;
        let best = null;
        let bestLength = -1;
        const visit = (nodes) => {
            for (const node of nodes) {
                if (node.actionID) {
                    const href = this.venderMenuHref(node).split("?")[0];
                    if (href !== "/odoo" && href !== "/vender" && (path === href || path.startsWith(href + "/")) && href.length > bestLength) {
                        best = node.id;
                        bestLength = href.length;
                    }
                }
                if (node.childrenTree?.length) {
                    visit(node.childrenTree);
                }
            }
        };
        visit(this.currentAppSections);
        const selected = this.venderSidebar.selectedId;
        return best ?? (this.currentAppSections.some((section) => this.venderSectionHasMenu(section, selected)) ? selected : null);
    }

    venderSectionHasMenu(section, menuId) {
        if (!menuId) {
            return false;
        }
        if (section.id === menuId) {
            return true;
        }
        return section.childrenTree?.some((child) => this.venderSectionHasMenu(child, menuId)) ?? false;
    }

    isVenderSectionExpanded(section) {
        const manual = this.venderSidebar.expanded[section.id];
        if (manual !== undefined) {
            return manual;
        }
        const active = this.venderSelectedMenuId;
        // Opening a deep link must reveal its parent sections; otherwise the
        // first top-level group is the initial visible group.
        return this.venderSectionHasMenu(section, active) ||
            (!active && this.currentAppSections[0]?.id === section.id);
    }

    isVenderMenuActive(menu) {
        return this.venderSelectedMenuId === menu.id;
    }

    toggleVenderSection(section, event) {
        const nestedInFlyout = Boolean(event?.currentTarget?.closest(".vender_shell_flyout"));
        if (!nestedInFlyout) {
            // Top-level sections only open on click, in both expanded and collapsed
            // sidebars. Never grow nested menus inside the primary sidebar.
            const opening = this.venderSidebar.flyoutId !== section.id;
            this.venderSidebar.flyoutId = opening ? section.id : null;
            if (opening && event?.currentTarget) {
                this.venderFlyoutTrigger = event.currentTarget;
                const rect = event.currentTarget.getBoundingClientRect();
                this.venderSidebar.flyoutTop = Math.max(
                    65, Math.min(rect.top, window.innerHeight - 300)
                );
                window.requestAnimationFrame(() => {
                    if (this.venderSidebar.flyoutId === section.id) {
                        document.querySelector(
                            ".vender_shell_flyout_children a, .vender_shell_flyout_children button"
                        )?.focus();
                    }
                });
            }
            return;
        }
        // Deeper groups expand only within their already-open flyout.
        const expanded = this.isVenderSectionExpanded(section);
        this.venderSidebar.expanded = { ...this.venderSidebar.expanded, [section.id]: !expanded };
    }

    isVenderFlyoutOpen(section) {
        return this.venderSidebar.flyoutId === section.id;
    }

    closeVenderFlyout(restoreFocus = false) {
        this.venderSidebar.flyoutId = null;
        if (restoreFocus && this.venderFlyoutTrigger?.isConnected) {
            this.venderFlyoutTrigger.focus();
        }
    }

    async selectVenderSidebarMenu(menu) {
        if (!menu) {
            return;
        }
        // Odoo enforces permissions and prompts for unsaved changes here.
        const previousRoute = window.location.pathname + window.location.search;
        await this.menuService.selectMenu(menu);
        // Odoo 20 batches browser URL updates separately from action events.
        // Observe the committed URL after the native action resolves, rather
        // than enabling Back merely because a user clicked a menu.
        const observeCommittedRoute = (attempt = 0) => {
            const current = window.location.pathname + window.location.search;
            if (current !== previousRoute || attempt >= 18) {
                this.onVenderRouteChange();
            } else {
                window.requestAnimationFrame(() => observeCommittedRoute(attempt + 1));
            }
        };
        window.requestAnimationFrame(() => observeCommittedRoute());
        this.venderSidebar.selectedId = menu.id;
        this.closeVenderFlyout();
        this.closeVenderMobileSidebar();
    }

}
