//DESCRIPTION: Quickly switch display performance and screen mode in the active layout window.

/*
    InDesign ExtendScript 
    Copyright (c) 2026 www.TakeItEasy.dk
    Licensed under the MIT License.
    
    This script is provided "as is", without warranty of any kind.
    Use at your own risk. The author accepts no liability for any
    damages or data loss resulting from its use.
*/

#target "InDesign"
#targetengine "TakeItEasyViewControls"

(function () {
    var key = "takeItEasyViewControls";
    var old = $.global[key];
    if (old) {
        try {
            if (old.version === "1.1.0") { old.window.show(); old.sync(); return; }
            old.window.close();
        } catch (_) {}
    }

    var win = new Window("palette", "View Controls · takeiteasy.dk", undefined, {resizeable: false});
    win.orientation = "column";
    win.alignChildren = "fill";
    win.spacing = 8;
    win.margins = 12;
    var fold = makeCollapsiblePalette(win, "View Controls");
    var body = fold.body;
    body.spacing = 8;
    var controls = [];
    var idle = null;
    var closed = false;
    var display = body.add("panel", undefined, "Display Performance");
    display.orientation = "row";
    display.margins = 10;
    var screen = body.add("panel", undefined, "Screen Mode");
    screen.orientation = "column";
    screen.alignChildren = "fill";
    screen.margins = 10;
    var row1 = screen.add("group");
    var row2 = screen.add("group");
    var status = body.add("statictext", undefined, "Open a layout document.");
    status.preferredSize.width = 290;
    var hint = body.add("statictext", undefined, "Presentation: press Esc to return.");
    hint.helpTip = "Presentation may hide floating palettes until you exit it.";

    function activeLayout() {
        try {
            if (!app.documents.length || !app.layoutWindows.length) return null;
            var w = app.activeWindow;
            if (w && w.isValid && w instanceof LayoutWindow) return w;
        } catch (_) {}
        return null;
    }

    function addChoice(parent, label, property, value, width, tip) {
        var b = parent.add("button", undefined, label);
        b.preferredSize = [width, 28];
        b.helpTip = tip;
        controls.push({button: b, label: label, property: property, value: value});
        b.onClick = function () {
            var w = activeLayout();
            if (!w) { sync(); return; }
            try { w[property] = value; }
            catch (error) { alert("Could not change the view.\n" + error.message, "View Controls"); }
            sync();
        };
    }

    addChoice(display, "Fast", "viewDisplaySetting", ViewDisplaySettings.OPTIMIZED, 86,
        "Fast Display: use placeholders for graphics to reduce redraw work.");
    addChoice(display, "Typical", "viewDisplaySetting", ViewDisplaySettings.TYPICAL, 86,
        "Typical Display: use lower-resolution image previews.");
    addChoice(display, "High Quality", "viewDisplaySetting", ViewDisplaySettings.HIGH_QUALITY, 108,
        "High Quality Display: render detailed image previews; redraw can be slower.");
    addChoice(row1, "Normal", "screenMode", ScreenModeOptions.PREVIEW_OFF, 90, "Show normal editing aids.");
    addChoice(row1, "Preview", "screenMode", ScreenModeOptions.PREVIEW_TO_PAGE, 90, "Preview the trimmed page.");
    addChoice(row1, "Bleed", "screenMode", ScreenModeOptions.PREVIEW_TO_BLEED, 90, "Preview including bleed.");
    addChoice(row2, "Slug", "screenMode", ScreenModeOptions.PREVIEW_TO_SLUG, 90, "Preview including the slug area.");
    addChoice(row2, "Presentation", "screenMode", ScreenModeOptions.PRESENTATION_PREVIEW, 186,
        "Enter Presentation. Press Esc to return to editing.");

    function sync() {
        if (closed) return;
        var w = activeLayout();
        var labels = [];
        for (var i = 0; i < controls.length; i++) {
            var c = controls[i];
            var selected = false;
            try { selected = w !== null && w[c.property] == c.value; } catch (_) {}
            // A leading bullet remains readable in both light and dark ScriptUI themes.
            var text = (selected ? "\u2022 " : "") + c.label;
            if (c.button.text !== text) c.button.text = text;
            c.button.enabled = w !== null;
            if (selected) labels.push(c.label);
        }
        var message = w ? labels.join(" / ") : "Open a layout document.";
        if (status.text !== message) status.text = message;
    }

    win.onActivate = sync;
    win.onClose = function () {
        closed = true;
        try { if (idle && idle.isValid) idle.remove(); } catch (_) {}
        $.global[key] = null;
    };
    $.global[key] = {version: "1.1.0", window: win, sync: sync, fold: fold};
    // Keep the indicators current after menu shortcuts and document switches.
    // The idle handler only reads state; it never changes the document or view.
    try {
        idle = app.idleTasks.add({name: "TakeItEasyViewControlsSync", sleep: 750});
        idle.addEventListener(IdleEvent.ON_IDLE, sync);
    } catch (_) {}
    sync();
    win.show();

    function makeCollapsiblePalette(win, compactTitle) {
        var header = win.add("group");
        header.alignment = ["left", "top"];
        var toggle = header.add("button", undefined, "- " + compactTitle);
        toggle.preferredSize = [156, 24];
        toggle.helpTip = "Collapse palette";
        var body = win.add("group");
        body.orientation = "column";
        body.alignChildren = "fill";
        body.spacing = 7;
        var collapsed = false, saved;
        // Keep the content container live: hiding/disabling it can strand native
        // edit controls on macOS. Preserve individual child visibility instead.
        function hideChildren() {
            saved.children = [];
            for (var i = 0; i < body.children.length; i++) {
                saved.children.push(body.children[i].visible);
                body.children[i].visible = false;
            }
        }
        function restoreChildren() {
            for (var i = 0; i < body.children.length; i++)
                body.children[i].visible = saved.children[i];
        }
        function pair(value) { return [value[0], value[1]]; }
        function setCollapsed(value) {
            value = !!value;
            if (value === collapsed) return;
            var position = pair(win.location);
            if (value) {
                saved = {size:pair(win.size), min:pair(body.minimumSize),
                    max:pair(body.maximumSize), pref:pair(body.preferredSize),
                    windowMin:pair(win.minimumSize), spacing:win.spacing,
                    margins:[win.margins.left, win.margins.top, win.margins.right, win.margins.bottom]};
                hideChildren();
                body.minimumSize = [0,0];
                body.maximumSize = [0,0];
                body.preferredSize = [0,0];
                win.minimumSize = [0,0];
                win.spacing = 0;
                win.margins = [2, 2, 2, 2];
            } else {
                body.maximumSize = saved.max;
                body.minimumSize = saved.min;
                body.preferredSize = saved.pref;
                restoreChildren();
                win.minimumSize = saved.windowMin;
                win.spacing = saved.spacing;
                win.margins = saved.margins;
            }
            collapsed = value;
            toggle.text = (collapsed ? "+ " : "- ") + compactTitle;
            toggle.helpTip = collapsed ? "Expand palette" : "Collapse palette";
            win.layout.layout(true);
            if (collapsed) {
                win.size = [header.size.width + win.margins.left + win.margins.right,
                    header.size.height + win.margins.top + win.margins.bottom];
            } else {
                win.size = saved.size;
            }
            win.layout.resize();
            win.location = position;
            // Refresh native hit regions after restoring the expanded bounds.
            var bounds = [win.bounds.left, win.bounds.top, win.bounds.right, win.bounds.bottom];
            win.bounds = [bounds[0], bounds[1], bounds[2] + 1, bounds[3]];
            win.bounds = bounds;
            win.layout.resize();
            win.update();
        }
        toggle.onClick = function () { setCollapsed(!collapsed); };
        return {body:body, toggle:toggle, setCollapsed:setCollapsed,
            isCollapsed:function () { return collapsed; }};
    }
}());
