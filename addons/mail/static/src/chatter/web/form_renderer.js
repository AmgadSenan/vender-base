import { AttachmentView } from "@mail/core/common/attachment_view";
import { Chatter } from "@mail/chatter/web_portal_project/chatter";

import { onMounted, onWillUnmount, signal, types, useEffect } from "@odoo/owl";

import { browser } from "@web/core/browser/browser";
import { _t } from "@web/core/l10n/translation";
import { SIZES } from "@web/core/ui/ui_utils";
import { useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { useDebounced } from "@web/core/utils/timing";
import { FormRenderer } from "@web/views/form/form_renderer";
import { render } from "@web/owl2/utils";

patch(FormRenderer.prototype, {
    setup() {
        super.setup();
        this.mailComponents = {
            AttachmentView,
            Chatter,
        };
        if (this.env.services["mail.store"]) {
            this.mailStore = useService("mail.store");
            this.thread = signal(null, {
                type: types.instanceOf(this.mailStore["mail.thread"]),
            });
        }
        this.uiService = useService("ui");
        this.mailPopoutService = useService("mail.popout");

        // Native bottom chatter is unchanged. Only aside chatter gets a toggle.
        this.venderChatterOpen = signal(false);
        this.venderChatterLabels = {
            open: _t("Open chatter"),
            close: _t("Close chatter"),
            heading: _t("Chatter"),
        };
        useEffect(() => {
            // Reset only when the record identity changes, not on other updates.
            const recordId = this.props.record.resId;
            if (this.venderChatterRecordId !== recordId) {
                this.venderChatterRecordId = recordId;
                this.venderChatterOpen.set(false);
            }
        });
        this.onVenderChatterKeydown = (event) => {
            if (event.key === "Escape" && this.venderChatterOpen()) {
                if (event.target.closest(".modal, .o_dialog, .o-dropdown--menu")) {
                    return;
                }
                this.closeVenderChatter(true);
            }
        };
        onMounted(() => browser.addEventListener("keydown", this.onVenderChatterKeydown));
        onWillUnmount(() => browser.removeEventListener("keydown", this.onVenderChatterKeydown));

        this.onResize = useDebounced(() => render(this), 200);
        onMounted(() => browser.addEventListener("resize", this.onResize));
        onWillUnmount(() => browser.removeEventListener("resize", this.onResize));
    },
    toggleVenderChatter() {
        this.venderChatterOpen.set(!this.venderChatterOpen());
    },
    closeVenderChatter(restoreFocus = false) {
        this.venderChatterOpen.set(false);
        if (restoreFocus) {
            browser.requestAnimationFrame(() => {
                this.rootRef()?.querySelector(".o-vender-chatter-toggle")?.focus();
            });
        }
    },
    /**
     * @returns {boolean}
     */
    hasFile() {
        if (!this.mailStore || !this.props.record.resId) {
            return false;
        }
        this.thread.set(
            this.mailStore["mail.thread"].insert({
                id: this.props.record.resId,
                model: this.props.record.resModel,
            })
        );
        return this.thread().attachmentsInWebClientView.length > 0;
    },
    mailLayout(hasAttachmentContainer) {
        const xxl = this.uiService.size >= SIZES.XXL;
        const hasFile = this.hasFile();
        const hasChatter = !!this.mailStore;
        const hasExternalWindow = !!this.mailPopoutService.externalWindow;
        if (hasExternalWindow && hasFile && hasAttachmentContainer) {
            if (xxl) {
                return "EXTERNAL_COMBO_XXL"; // chatter on the side, attachment in separate tab
            }
            return "EXTERNAL_COMBO"; // chatter on the bottom, attachment in separate tab
        }
        if (hasChatter) {
            if (xxl) {
                if (hasAttachmentContainer && hasFile) {
                    return "COMBO"; // chatter on the bottom, attachment on the side
                }
                return "SIDE_CHATTER"; // chatter on the side, no attachment
            }
            return "BOTTOM_CHATTER"; // chatter on the bottom, no attachment
        }
        return "NONE";
    },
});
