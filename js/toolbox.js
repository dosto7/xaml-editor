const arrToolbox = Object.keys(objDefaults);

// added after arrToolbox -> not in the toolbox
objDefaults.TabItem = {
    ...objDefaults.ContentControl,
    Header: "",
    BorderBrush: "#FFACACAC",
    Background: "LinearGradientBrush",
    HorizontalContentAlignment: "Stretch",
    VerticalContentAlignment: "Stretch",
    Padding: "6,2,6,2"
};
objDefaults.Window = objWindowDefaults.Window;
objDefaults.Page = objWindowDefaults.Page;
objDefaults.UserControl = objWindowDefaults.UserControl;

const objStartValues = {
    Border: { Width: "100", Height: "100", BorderBrush: "Black", BorderThickness: "1" },
    Button: { Content: "Button", Width: "75" },
    Calendar: {},
    Canvas: { Width: "100", Height: "100" },
    CheckBox: { Content: "CheckBox" },
    ComboBox: { Width: "120" },
    ContentControl: { Width: "100", Height: "100" },
    DataGrid: { Width: "100", Height: "100" },
    DatePicker: {},
    DockPanel: { Width: "100", Height: "100" },
    DocumentViewer: { Width: "240", Height: "160" },
    Ellipse: { Width: "100", Height: "100", Fill: "#FFF4F4F5", Stroke: "Black" },
    Expander: { Header: "Expander", Width: "120" },
    Frame: { Width: "100", Height: "100" },
    Grid: { Width: "100", Height: "100" },
    GridSplitter: { Width: "5", Height: "100" },
    GroupBox: { Header: "GroupBox", Width: "100", Height: "100" },
    Image: { Width: "100", Height: "100" },
    Label: { Content: "Label" },
    ListBox: { Width: "100", Height: "100" },
    ListView: { Width: "100", Height: "100" },
    MediaElement: { Width: "100", Height: "100" },
    Menu: { Width: "200", Height: "22" },
    PasswordBox: { Width: "120" },
    ProgressBar: { Width: "100", Height: "10" },
    RadioButton: { Content: "RadioButton" },
    Rectangle: { Width: "100", Height: "100", Fill: "#FFF4F4F5", Stroke: "Black" },
    RichTextBox: { Width: "100", Height: "100" },
    ScrollBar: { Height: "100" },
    ScrollViewer: { Width: "100", Height: "100" },
    Separator: { Width: "100" },
    Slider: { Width: "100" },
    StackPanel: { Width: "100", Height: "100" },
    StatusBar: { Width: "200", Height: "24" },
    TabControl: { Width: "200", Height: "100" },
    TextBlock: { Text: "TextBlock", TextWrapping: "Wrap" },
    TextBox: { Text: "TextBox", TextWrapping: "Wrap", Width: "120" },
    ToolBar: { Width: "150", Height: "30" },
    ToolBarPanel: { Width: "150", Height: "30" },
    ToolBarTray: { Width: "200", Height: "32" },
    TreeView: { Width: "100", Height: "100" },
    Viewbox: { Width: "100", Height: "100" },
    WebBrowser: { Width: "100", Height: "100" },
    WindowsFormsHost: { Width: "100", Height: "100" },
    WrapPanel: { Width: "100", Height: "100" }
};

const objItemTypes = {
    ComboBox: "ComboBoxItem",
    ListBox: "ListBoxItem",
    ListView: "ListViewItem",
    Menu: "MenuItem",
    TreeView: "TreeViewItem",
    StatusBar: "StatusBarItem"
};

const arrContainers = [
    "Grid", "Canvas", "StackPanel", "WrapPanel", "DockPanel", "ToolBar", "ToolBarPanel", "ToolBarTray"
];
const arrSingleContainers = [
    "Border", "GroupBox", "ContentControl", "Viewbox", "ScrollViewer", "Expander", "TabItem"
];

const objIcons = {
    Pointer: "M4 2l13 9-6 1-3 6zM11 12l4 6",
    Border: "M3 3h14v14H3zM1 3h4m10 0h4M1 17h4m10 0h4M3 1v4m14-4v4M3 15v4m14-4v4",
    Button: "M10 15H2V5h16v6M11 10l7 4-3 1-1 3z",
    Calendar: "M2 4h16v14H2zM2 8h16M6 2v4m8-4v4M6 11h1m3 0h1m3 0h1M6 14h1m3 0h1",
    Canvas: "M3 3h14v14H3zM6 6h4v4H6zm5 5h3v3h-3z",
    CheckBox: "M2 2h16v16H2zM5 10l4 4 6-9",
    ComboBox: "M2 3h16v6H2zM2 9v8h12V9M13 5l1.5 2L16 5M5 12h5m-5 2.5h3",
    ContentControl: "M2 3h16v14H2zM6 7h8v6H6z",
    DataGrid: "M2 3h16v14H2zM2 7h16M2 12h16M7 7v10m6-10v10",
    DatePicker: "M2 4h16v12H2zM5 7h3m-3 3h3m4-1 2 2 2-2",
    DockPanel: "M2 3h16v14H2zM2 7h16M7 7v10",
    DocumentViewer: "M4 2h8l4 4v12H4zM12 2v5h4M7 10h6m-6 3h6",
    Ellipse: "M18 10a8 7 0 1 1-16 0 8 7 0 1 1 16 0",
    Expander: "M2 4h16v12H2zM2 9h16M12 6l2 1.5L16 6",
    Frame: "M2 3h16v14H2zM2 7h16M5 5h.3M8 5h.3",
    Grid: "M2 2h16v16H2zM2 8h16M8 2v16",
    GridSplitter: "M2 3h5v14H2zm11 0h5v14h-5zM10 2v16",
    GroupBox: "M4 5H2v12h16V5h-5M6 3h5v4H6z",
    Image: "M2 3h16v14H2zM2 15l5-6 4 4 2-2 5 5M14 7a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
    Label: "M4 17L10 3l6 14M6 12h8",
    ListBox: "M2 3h16v14H2zM5 7h.5m3 0h6M5 10h.5m3 0h6M5 13h.5m3 0h4",
    ListView: "M2 3h16v14H2zM2 7h16M6 10h8m-8 3h8",
    MediaElement: "M2 3h16v14H2zM8 6l6 4-6 4z",
    Menu: "M2 3h16v5H2zM3 8v9h9V8M5 11h5m-5 3h3",
    PasswordBox: "M2 5h16v10H2zM6 10h.2m3.7 0h.2m3.7 0h.2",
    ProgressBar: "M1 6h18v8H1zM4 8v4m3-4v4m3-4v4",
    RadioButton: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M13 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    Rectangle: "M2 4h16v12H2z",
    RichTextBox: "M3 2h14v16H3zM6 6h8m-8 3h8m-8 3h5",
    ScrollBar: "M2 6h16v8H2zM5 9l-1 1 1 1m10-2 1 1-1 1M9 6v8",
    ScrollViewer: "M2 2h16v16H2zM14 2v16M2 14h12",
    Separator: "M2 10h16",
    Slider: "M2 10h4m4 0h8M6 5h4v10H6z",
    StackPanel: "M3 2h14v16H3zM6 5h8v3H6zm0 6h8v3H6z",
    StatusBar: "M2 4h16v12H2zM2 11h16m-4 5 4-5",
    TabControl: "M2 4h6v3h10v10H2zM10 4h6v3M5 10h6",
    TextBlock: "M3 3h14v14H3zM6 7V6h8v1m-4-1v8m-2 0h4",
    TextBox: "M2 4h16v12H2zM5 13l2.5-6 2.5 6m-4-2h3M13 7v6",
    ToolBar: "M2 5h16v10H2zM5 8v4m4-4v4m4-4v4",
    ToolBarPanel: "M2 3h16v14H2zM2 8h16M6 3v5m4-5v5",
    ToolBarTray: "M2 3h16v6H2zm0 8h16v6H2zM6 3v6m4 2v6",
    TreeView: "M3 3v13h4M3 6h4M10 4h7v4h-7zm0 10h7v4h-7z",
    Viewbox: "M2 3h16v14H2zM6 12l7-6m-4 0h4v4",
    WebBrowser: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M2 10h16M10 2q-7 8 0 16 7-8 0-16",
    Window: "M2 3h16v14H2zM2 7h16M5 5h.3M8 5h.3",
    WindowsFormsHost: "M2 3h16v14H2zM2 7h16M5 10h6v4H5z",
    WrapPanel: "M2 3h16v14H2zM5 6h4v3H5zm7 0h3v3h-3zM5 12h6v2H5z"
};

function getIcon(strType) {
    let strIcon = strType;
    if (strType === "TabItem") {
        strIcon = "TabControl";
    }
    if (strType === "Page" || strType === "UserControl") {
        strIcon = "Window";
    }
    return '<svg aria-hidden="true" viewBox="0 0 20 20"><path d="' + objIcons[strIcon] + '"/></svg>';
}

let strTool = "Pointer";

function selectTool(strType) {
    strTool = strType;
    for (const btnTool of document.querySelectorAll("[data-tool]")) {
        btnTool.classList.toggle("active", btnTool.dataset.tool === strType);
    }
    divSurface.classList.toggle("placing", strType !== "Pointer");
    showHint();
}

function showTools() {
    const strSearch = txtToolSearch.value.toLowerCase().trim();
    divTools.replaceChildren();
    for (const strType of ["Pointer", ...arrToolbox]) {
        if (strType.toLowerCase().includes(strSearch)) {
            divTools.append(buildTool(strType));
        }
    }
    if (divTools.children.length === 0) {
        divTools.append("No controls found.");
    }
}

function buildTool(strType) {
    const btnTool = document.createElement("button");
    btnTool.innerHTML = getIcon(strType) + strType;
    btnTool.dataset.tool = strType;
    btnTool.classList.toggle("active", strType === strTool);

    // browser reports a click after a drop -> ignore
    let blnDropped = false;
    btnTool.onclick = function () {
        if (blnDropped) {
            return;
        }
        selectTool(strType);
        closePanels();
    };
    if (strType === "Pointer") {
        return btnTool;
    }

    btnTool.title = "Drag onto the window, click to place, or double-click to insert";
    btnTool.ondblclick = function () {
        insertControl(strType, findTarget(getSelected(), strType));
    };

    btnTool.onpointerdown = function (evtPointer) {
        blnDropped = false;
        if (evtPointer.button === 0) {
            btnTool.setPointerCapture(evtPointer.pointerId);
        }
    };
    btnTool.onpointermove = function (evtPointer) {
        if (!btnTool.hasPointerCapture(evtPointer.pointerId)) {
            return;
        }
        const divDragHint = getElement("divDragHint");
        divDragHint.textContent = strType;
        divDragHint.style.left = evtPointer.clientX + 14 + "px";
        divDragHint.style.top = evtPointer.clientY + 10 + "px";
        divDragHint.hidden = false;
        divSurface.classList.add("placing");
    };
    btnTool.onpointerup = function (evtPointer) {
        if (evtPointer.button !== 0) {
            return;
        }
        const elTarget = document.elementFromPoint(evtPointer.clientX, evtPointer.clientY);
        if (!divSurface.contains(elTarget)) {
            return;
        }
        blnDropped = true;
        insertControl(strType, findTargetAt(elTarget, strType), evtPointer);
    };
    btnTool.onlostpointercapture = function () {
        getElement("divDragHint").hidden = true;
        divSurface.classList.toggle("placing", strTool !== "Pointer");
    };
    return btnTool;
}
