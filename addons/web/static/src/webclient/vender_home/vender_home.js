import { Component, proxy, useProps } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { useService } from "@web/core/utils/hooks";
import { standardActionServiceProps } from "@web/webclient/actions/action_plugin";

const HOME_XMLID = "web.menu_home";

/** Vender's first-class home, backed only by Odoo's allowed root menus. */
export class VenderHome extends Component {
    static template = "web.VenderHomeLauncher";
    props = useProps(standardActionServiceProps);

    setup() {
        this.menu = useService("menu");
        this.state = proxy({ query: "" });
        this.labels = {
            title: _t("Applications"),
            subtitle: _t("Choose an application to start working."),
            search: _t("Search applications"),
            empty: _t("No applications are available."),
            noResults: _t("No applications match your search."),
            clearSearch: _t("Clear search"),
        };
    }

    get apps() {
        const query = this.state.query.trim().toLocaleLowerCase();
        return this.menu.getApps().filter(
            (app) =>
                app.xmlid !== HOME_XMLID &&
                (!query || app.name.toLocaleLowerCase().includes(query))
        );
    }

    get hasSearch() {
        return Boolean(this.state.query.trim());
    }

    onSearch(ev) {
        this.state.query = ev.target.value;
    }

    clearSearch() {
        this.state.query = "";
    }

    onSearchKeydown(ev) {
        if (ev.key === "Escape" && this.state.query) {
            this.clearSearch();
            ev.target.value = "";
        } else if (ev.key === "Enter" && this.hasSearch && this.apps.length === 1) {
            ev.preventDefault();
            return this.openApp(this.apps[0]);
        }
    }

    openApp(app) {
        // Some root apps have no direct action; Odoo resolves their first
        // available child action. Do not hide those legitimate app menus.
        // Native action manager retains unsaved-change checks, breadcrumbs,
        // router paths, offline support, and access-control enforcement.
        return this.menu.selectMenu(app);
    }
}

registry.category("actions").add("web.vender_home", VenderHome);
