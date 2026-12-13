import { registry } from "@web/core/registry";
import { patch } from "@web/core/utils/patch";
import { append, createElement, extractAttributes, setAttributes } from "@web/core/utils/xml";
import { FormCompiler } from "@web/views/form/form_compiler";

/** @this {FormCompiler} */
function compileChatter(node, params) {
    const chatterContainerXml = createElement("t");
    setAttributes(chatterContainerXml, {
        "t-component": "__comp__.mailComponents.Chatter",
        has_activities: "__comp__.props.archInfo.has_activities",
        hasAttachmentPreview: Boolean(
            this.templates.FormRenderer.querySelector(".o_attachment_preview")
        ),
        hasParentReloadOnActivityChanged: Boolean(node.getAttribute("reload_on_activity")),
        hasParentReloadOnAttachmentsChanged: Boolean(node.getAttribute("reload_on_attachment")),
        hasParentReloadOnFollowersUpdate: Boolean(node.getAttribute("reload_on_follower")),
        hasParentReloadOnMessagePosted: Boolean(node.getAttribute("reload_on_post")),
        isAttachmentBoxVisibleInitially: Boolean(node.getAttribute("open_attachments")),
        threadId: "__comp__.props.record.resId or undefined",
        threadModel: "__comp__.props.record.resModel",
        record: "__comp__.props.record",
        saveRecord: "() => __comp__.save and __comp__.save()",
    });
    const chatterContainerHookXml = createElement("div");
    chatterContainerHookXml.classList.add("o-mail-ChatterContainer", "o-mail-Form-chatter");
    setAttributes(chatterContainerHookXml, { "t-if": "!__comp__.env.inDialog" });
    append(chatterContainerHookXml, chatterContainerXml);
    return chatterContainerHookXml;
}

function compileAttachmentPreview(node, params) {
    const webClientViewAttachmentViewContainerHookXml = createElement("div");
    webClientViewAttachmentViewContainerHookXml.classList.add("o_attachment_preview");
    const webClientViewAttachmentViewContainerXml = createElement("t");
    setAttributes(webClientViewAttachmentViewContainerXml, {
        "t-component": "__comp__.mailComponents.AttachmentView",
        thread: "__comp__.thread",
    });
    append(webClientViewAttachmentViewContainerHookXml, webClientViewAttachmentViewContainerXml);
    return webClientViewAttachmentViewContainerHookXml;
}

registry.category("form_compilers").add("chatter_compiler", {
    selector: "chatter",
    fn: compileChatter,
});

registry.category("form_compilers").add("attachment_preview_compiler", {
    selector: "div.o_attachment_preview",
    fn: compileAttachmentPreview,
});

patch(FormCompiler.prototype, {
    compile(node, params) {
        const res = super.compile(node, params);
        const chatterContainerHookXml = res.querySelector(".o-mail-Form-chatter");
        if (!chatterContainerHookXml) {
            return res; // no chatter, keep the result as it is
        }
        const chatterContainerXml = chatterContainerHookXml.querySelector(
            "t[t-component='__comp__.mailComponents.Chatter']"
        );
        setAttributes(chatterContainerXml, {
            isChatterAside: "false",
            isInFormSheetBg: "false",
            saveRecord: "__comp__.props.saveRecord",
        });
        if (chatterContainerHookXml.parentNode.classList.contains("o_form_sheet")) {
            return res; // if chatter is inside sheet, keep it there
        }
        const formSheetBgXml = res.querySelector(".o_form_sheet_bg");
        const parentXml = formSheetBgXml && formSheetBgXml.parentNode;
        if (!parentXml) {
            return res; // miss-config: a sheet-bg is required for the rest
        }

        const webClientViewAttachmentViewHookXml = res.querySelector(".o_attachment_preview");
        const hasPreview = !!webClientViewAttachmentViewHookXml;
        if (webClientViewAttachmentViewHookXml) {
            // in sheet bg (attachment viewer present)
            setAttributes(webClientViewAttachmentViewHookXml, {
                "t-if": `__comp__.mailLayout(${hasPreview}) == "COMBO"`,
            });
            const sheetBgChatterContainerHookXml = chatterContainerHookXml.cloneNode(true);
            sheetBgChatterContainerHookXml.classList.add("o-isInFormSheetBg", "w-auto");
            setAttributes(sheetBgChatterContainerHookXml, {
                "t-if": `__comp__.mailLayout(${hasPreview}) == "COMBO"`,
            });
            append(formSheetBgXml, sheetBgChatterContainerHookXml);
            const sheetBgChatterContainerXml = sheetBgChatterContainerHookXml.querySelector(
                "t[t-component='__comp__.mailComponents.Chatter']"
            );
            setAttributes(sheetBgChatterContainerXml, {
                isInFormSheetBg: "true",
                isChatterAside: "false",
            });
        }
        // Only aside chatter gets the overlay. Native bottom chatter and
        // the special COMBO attachment layout remain unchanged.
        const sideChatter = `["SIDE_CHATTER", "EXTERNAL_COMBO_XXL"].includes(__comp__.mailLayout(${hasPreview}))`;
        const toggle = createElement("button", {
            type: "button",
            class: "o-vender-chatter-toggle btn btn-secondary d-print-none",
            "t-if": `!__comp__.env.inDialog && ${sideChatter}`,
            "t-att-title": "__comp__.venderChatterOpen() ? __comp__.venderChatterLabels.close : __comp__.venderChatterLabels.open",
            "t-att-aria-label": "__comp__.venderChatterOpen() ? __comp__.venderChatterLabels.close : __comp__.venderChatterLabels.open",
            "t-att-aria-expanded": "__comp__.venderChatterOpen()",
            "t-on-click": "() => __comp__.toggleVenderChatter()",
        });
        append(toggle, createElement("i", { class: "oi", "data-icon": "forum", "aria-hidden": "true" }));
        append(toggle, createElement("span", {
            class: "ms-2",
            "t-out": "__comp__.venderChatterLabels.heading",
        }));
        parentXml.insertBefore(toggle, chatterContainerHookXml);

        const scrim = createElement("div", {
            class: "o-vender-chatter-scrim d-print-none",
            "t-if": `!__comp__.env.inDialog && ${sideChatter} && __comp__.venderChatterOpen()`,
            "t-on-click": "() => __comp__.closeVenderChatter(true)",
        });
        parentXml.insertBefore(scrim, chatterContainerHookXml);

        const panelHeading = createElement("div", {
            class: "o-vender-chatter-panel-heading d-print-none",
        });
        append(panelHeading, createElement("strong", {
            "t-out": "__comp__.venderChatterLabels.heading",
        }));
        const close = createElement("button", {
            type: "button",
            class: "btn btn-link o-vender-chatter-close",
            "t-att-title": "__comp__.venderChatterLabels.close",
            "t-att-aria-label": "__comp__.venderChatterLabels.close",
            "t-on-click": "() => __comp__.closeVenderChatter(true)",
        });
        append(close, createElement("i", { class: "oi", "data-icon": "close", "aria-hidden": "true" }));
        append(panelHeading, close);
        chatterContainerHookXml.insertBefore(panelHeading, chatterContainerHookXml.firstChild);

        // after sheet bg (standard position, either aside or below)
        setAttributes(chatterContainerXml, {
            isInFormSheetBg: `["COMBO", "BOTTOM_CHATTER"].includes(__comp__.mailLayout(${hasPreview}))`,
            isChatterAside: `["SIDE_CHATTER", "EXTERNAL_COMBO_XXL"].includes(__comp__.mailLayout(${hasPreview}))`,
        });
        const { ["t-if"]: tIf } = extractAttributes(chatterContainerHookXml, ["t-if"]);
        setAttributes(chatterContainerHookXml, {
            "t-if": `${
                tIf ? tIf : "true"
            } and (!["COMBO", "NONE"].includes(__comp__.mailLayout(${hasPreview})))`, // opposite of sheetBgChatterContainerHookXml
            "t-attf-class": `{{ ${sideChatter} ? "o-aside w-print-100 o-vender-chatter-overlay" : "mt-4 mt-md-0" }} {{ ${sideChatter} && __comp__.venderChatterOpen() ? "is-vender-open" : "" }}`,
            "t-att-aria-hidden": `${sideChatter} && !__comp__.venderChatterOpen() ? "true" : "false"`,
            "t-att-inert": `${sideChatter} && !__comp__.venderChatterOpen() ? "" : undefined`,
        });
        append(parentXml, chatterContainerHookXml);
        return res;
    },
});
