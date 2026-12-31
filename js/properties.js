const objGroups = {
    "General": [
        "Title", "Icon", "Content", "Header", "Text", "Items", "Source", "IsChecked", "IsThreeState",
        "GroupName", "IsDefault", "IsCancel", "IsExpanded", "IsEditable", "IsReadOnly", "SelectedIndex",
        "SelectedDate", "DisplayMode", "Minimum", "Maximum", "Value", "IsIndeterminate", "Orientation",
        "TabStripPlacement", "ShowGridLines", "RowDefinitions", "ColumnDefinitions", "Stretch", "LastChildFill"
    ],
    "Window": [
        "WindowStartupLocation", "ResizeMode", "WindowStyle", "WindowState", "SizeToContent", "Topmost",
        "ShowInTaskbar", "ShowActivated"
    ],
    "Layout": [
        "Width", "Height", "HorizontalAlignment", "VerticalAlignment", "Margin", "Padding",
        "Canvas.Left", "Canvas.Top", "Canvas.Right", "Canvas.Bottom",
        "Grid.Row", "Grid.Column", "Grid.RowSpan", "Grid.ColumnSpan", "DockPanel.Dock", "Panel.ZIndex"
    ],
    "Brushes": [
        "Background", "Foreground", "BorderBrush", "Fill", "Stroke", "OpacityMask", "CaretBrush",
        "SelectionBrush", "SelectionTextBrush", "RowBackground", "AlternatingRowBackground",
        "HorizontalGridLinesBrush", "VerticalGridLinesBrush"
    ],
    "Appearance": [
        "BorderThickness", "CornerRadius", "StrokeThickness", "RadiusX", "RadiusY", "Visibility",
        "Opacity", "SnapsToDevicePixels"
    ],
    "Text": [
        "FontFamily", "FontSize", "FontWeight", "FontStyle", "FontStretch", "TextAlignment",
        "TextWrapping", "TextTrimming", "TextDecorations", "AcceptsReturn", "MaxLength", "CharacterCasing"
    ],
    "Advanced layout": [
        "MinWidth", "MaxWidth", "MinHeight", "MaxHeight", "HorizontalContentAlignment",
        "VerticalContentAlignment", "FlowDirection", "UseLayoutRounding", "ClipToBounds"
    ],
    "Behavior": [
        "IsEnabled", "IsHitTestVisible", "Focusable", "IsTabStop", "TabIndex", "ClickMode", "AllowDrop",
        "Cursor", "ForceCursor", "ToolTip"
    ]
};
const objOpenGroups = { General: true, Window: true, Layout: true, Brushes: true };
let blnAlphabetical = false;

function getDefaults(objControl, objParent) {
    const strType = objControl.strType;
    const objFields = { ...objDefaults[strType] };
    if (objItemTypes[strType]) {
        objFields.Items = "";
    }
    applyInheritedValues(objFields, strType, objParent);

    // own style replaces the type style
    const objDesign = getDesignOf(objControl);
    const strStyle = getStyleName(objControl.objExtra.Style) || "Type " + strType;
    let objStyle = objWindow.objStyles[strStyle] || {};
    if (objDesign) {
        objStyle = getDesignValues(objDesign);
    }
    for (const strName in objStyle) {
        if (strName in objFields) {
            objFields[strName] = objStyle[strName];
        }
    }

    // horizontal scroll bar -> other sizes
    if (strType === "ScrollBar" && objControl.objValues.Orientation === "Horizontal") {
        objFields.Width = "Auto";
        objFields.Height = "17";
        objFields.MinWidth = "0";
        objFields.MinHeight = "17";
        objFields.BorderThickness = "0,1,0,1";
    }

    if (!objParent) {
        return objFields;
    }
    if (arrContainers.includes(objParent.strType)) {
        objFields["Panel.ZIndex"] = "0";
    }
    if (objParent.strType === "Canvas") {
        objFields["Canvas.Left"] = "Auto";
        objFields["Canvas.Top"] = "Auto";
        objFields["Canvas.Right"] = "Auto";
        objFields["Canvas.Bottom"] = "Auto";
    }
    if (objParent.strType === "Grid") {
        objFields["Grid.Row"] = "0";
        objFields["Grid.Column"] = "0";
        objFields["Grid.RowSpan"] = "1";
        objFields["Grid.ColumnSpan"] = "1";
    }
    if (objParent.strType === "DockPanel") {
        objFields["DockPanel.Dock"] = "Left";
    }
    return objFields;
}

// Menu, StatusBar -> always the Windows font
function applyInheritedValues(objFields, strType, objParent) {
    if (strType === "Menu" || strType === "StatusBar") {
        return;
    }
    const arrInherited = ["FontFamily", "FontSize", "FontWeight", "FontStyle", "FontStretch", "FlowDirection"];
    // all others have their own text color
    if (["TextBlock", "ContentControl", "GroupBox"].includes(strType)) {
        arrInherited.push("Foreground");
    }
    for (const strName of arrInherited) {
        if (!(strName in objFields)) {
            continue;
        }
        let objAncestor = objParent;
        while (objAncestor && !objAncestor.objValues[strName]) {
            objAncestor = findControl(objAncestor.intParent);
        }
        if (objAncestor) {
            objFields[strName] = objAncestor.objValues[strName];
        }
    }
}

function getActualValues(objControl) {
    const objParent = findControl(objControl.intParent);
    return { ...getDefaults(objControl, objParent), ...objControl.objValues };
}

function getDataType(strName, objControl) {
    if (strName.startsWith("Canvas.")) {
        return "Double";
    }
    if (strName.startsWith("Grid.") || strName === "Panel.ZIndex") {
        return "Int32";
    }
    if (strName === "DockPanel.Dock") {
        return "Dock";
    }
    if (strName === "SelectionMode") {
        return objControl.strType + ".SelectionMode";
    }
    return objDataTypes[strName] || "String";
}

// "" -> valid, otherwise error message
function checkValue(strName, strValue, strDataType, objControl, arrOtherControls) {
    if (strValue === "") {
        return "";
    }
    if (objControl.strType in objWindowDefaults && strValue.startsWith("{")) {
        return "Use the XAML code for markup expressions.";
    }
    if (strName === "Name") {
        return checkName(strValue, objControl, arrOtherControls);
    }

    switch (strDataType) {
        case "Double":
        case "Int32":
            return checkNumber(strName, strValue, strDataType, objControl);
        case "Thickness":
        case "CornerRadius":
        case "Point":
        case "DoubleCollection":
            return checkNumberList(strName, strValue, strDataType);
        case "Brush":
            return checkColor(strValue);
        case "GridLength":
            return checkGridLengths(strValue);
        case "DataGridLength":
            return checkColumnWidth(strValue);
        case "Char":
            if (strValue.length !== 1) {
                return "Enter a single character.";
            }
            break;
        case "XmlLanguage":
            if (!/^[a-z]{1,8}(-[a-z0-9]{1,8})*$/i.test(strValue)) {
                return "Use a language tag such as en-US.";
            }
            break;
    }
    return "";
}

function checkName(strValue, objControl, arrOtherControls) {
    if (!/^[\p{L}_][\p{L}\d_]*$/u.test(strValue)) {
        return "Start with a letter or underscore. Use letters, digits and underscores.";
    }
    for (const objOther of arrOtherControls) {
        if (objOther !== objControl && objOther.objValues.Name === strValue) {
            return "This name is already in use.";
        }
    }
    return "";
}

function checkNumber(strName, strValue, strDataType, objControl) {
    const blnAutoAllowed = objDefaults[objControl.strType][strName] === "Auto"
        || strName.startsWith("Canvas.") || strName === "Width" || strName === "Height";
    if (strValue === "Auto" && blnAutoAllowed) {
        return "";
    }
    if (strValue === "Infinity" && strDataType === "Double" && strName.startsWith("Max")) {
        return "";
    }

    const dblNumber = Number(strValue);
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(strValue) || !Number.isFinite(dblNumber)) {
        return "Enter a number using a decimal point.";
    }
    // int.MaxValue in C#
    if (strDataType === "Int32" && (!Number.isInteger(dblNumber) || Math.abs(dblNumber) > 2147483647)) {
        return "Enter a whole number.";
    }

    const arrNegative = [
        "Panel.ZIndex", "Minimum", "Maximum", "Value", "Balance", "StrokeDashOffset", "SelectionStart",
        "SelectionEnd", "SelectedIndex", "UndoLimit", "TabIndex", "Band", "BandIndex"
    ];
    const arrAtMostOne = ["Opacity", "SelectionOpacity", "Volume", "Balance"];
    const arrAtLeastOne = ["MinLines", "MaxLines", "Grid.ColumnSpan", "Grid.RowSpan", "MaxPagesAcross"];
    const arrPositive = [
        "FontSize", "LineHeight", "Zoom", "SpeedRatio", "DragIncrement", "KeyboardIncrement", "StrokeMiterLimit"
    ];
    if (dblNumber < 0 && !arrNegative.includes(strName) && !strName.startsWith("Canvas.")) {
        return "Enter zero or a positive number.";
    }
    if (arrAtMostOne.includes(strName) && Math.abs(dblNumber) > 1) {
        return "The maximum is 1.";
    }
    if (arrPositive.includes(strName) && dblNumber <= 0) {
        return "Enter a positive number.";
    }
    if (arrAtLeastOne.includes(strName) && dblNumber < 1) {
        return "The minimum is 1.";
    }
    if (["SelectedIndex", "UndoLimit"].includes(strName) && dblNumber < -1) {
        return "The minimum is -1.";
    }
    return "";
}

function checkNumberList(strName, strValue, strDataType) {
    const arrNumbers = strValue.split(",");
    if (strDataType === "Thickness" && ![1, 2, 4].includes(arrNumbers.length)) {
        return "Use 1, 2 or 4 numbers.";
    }
    if (strDataType === "CornerRadius" && ![1, 4].includes(arrNumbers.length)) {
        return "Use 1 or 4 numbers.";
    }
    if (strDataType === "Point" && arrNumbers.length !== 2) {
        return "Enter two numbers.";
    }
    const blnNegativeAllowed = strName === "Margin" || ["Point", "DoubleCollection"].includes(strDataType);
    for (const strNumber of arrNumbers) {
        if (!/^-?(\d+\.?\d*|\.\d+)$/.test(strNumber.trim())) {
            return "Separate the numbers with commas.";
        }
        if (Number(strNumber) < 0 && !blnNegativeAllowed) {
            return "Use positive values or zero.";
        }
    }
    return "";
}

function checkColor(strValue) {
    if (/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(strValue)) {
        return "";
    }
    if (findOption(arrColorNames, strValue) !== "") {
        return "";
    }
    return "Enter a WPF color name, #RRGGBB or #AARRGGBB.";
}

function isGridLength(strValue) {
    return /^(Auto|\*|\d*\.?\d+\*?)$/.test(strValue);
}

function checkGridLengths(strValue) {
    for (const strLength of strValue.split(",")) {
        if (!isGridLength(strLength.trim())) {
            return "Use sizes such as 80, Auto, * or 2*.";
        }
    }
    return "";
}

function checkColumnWidth(strValue) {
    if (["SizeToCells", "SizeToHeader"].includes(strValue)) {
        return "";
    }
    if (strValue.includes(",")) {
        return "Enter a single width.";
    }
    return checkGridLengths(strValue);
}

function isCodeOnly(objControl, strName) {
    if (objControl.arrCodeOnly.includes(strName)) {
        return true;
    }
    if (strName in objControl.objValues) {
        // window: not sorted into objExtra
        return objControl === objWindow && objControl.objValues[strName].startsWith("{");
    }
    return strName in objControl.objExtra;
}

function buildField(strName, strDefault) {
    const objControl = getSelected();
    const strShownDefault = strDefault || "(none)";
    const divRow = document.createElement("div");
    divRow.className = "field";
    const lblName = document.createElement("label");
    lblName.textContent = strName;
    lblName.title = strName + " · Default: " + strShownDefault;
    const divValue = document.createElement("div");
    divValue.className = "value";

    const btnReset = document.createElement("button");
    btnReset.className = "reset";
    btnReset.title = "Reset " + strName + " to " + strShownDefault;
    btnReset.setAttribute("aria-label", btnReset.title);
    btnReset.disabled = !(strName in objControl.objValues);
    btnReset.onclick = function () {
        saveState();
        delete objControl.objValues[strName];
        if (strName === "SelectedIndex") {
            delete objOpenTabs[objControl.intId];
        }
        updateAll();
    };
    divRow.append(lblName, divValue, btnReset);

    if (isCodeOnly(objControl, strName)) {
        divValue.textContent = "Edit in XAML";
        divValue.title = objControl.objExtra[strName] || "This property uses nested markup.";
        divValue.classList.add("codeOnly");
        btnReset.disabled = true;
        return divRow;
    }

    const elInput = buildInput(strName, strDefault, objControl);
    elInput.id = "field-" + strName;
    lblName.htmlFor = elInput.id;
    if (getDataType(strName, objControl) === "Brush") {
        divValue.append(buildColorPicker(strName, elInput));
    }
    divValue.append(elInput);
    connectInput(elInput, strName, strDefault, objControl, divRow, btnReset);
    return divRow;
}

function buildInput(strName, strDefault, objControl) {
    const strDataType = getDataType(strName, objControl);
    const strValue = objControl.objValues[strName] || strDefault;
    const strTitle = strName + " · Default: " + (strDefault || "(none)");
    if (objOptions[strDataType]) {
        return buildOptionList(objOptions[strDataType], strValue, strDefault, strTitle);
    }

    const txtInput = document.createElement("input");
    txtInput.title = strTitle;
    txtInput.placeholder = "(none)";
    txtInput.autocomplete = "off";
    txtInput.value = strValue;
    if (strDataType === "Boolean") {
        txtInput.type = "checkbox";
        txtInput.checked = strValue.toLowerCase() === "true";
    } else if (strDataType === "DateTime" || strDataType === "DateTime?") {
        txtInput.type = "date";
        txtInput.value = strValue;
        // sv-SE -> 2026-12-31
        if (strValue === "Today") {
            txtInput.value = new Date().toLocaleDateString("sv-SE");
        }
    } else if (strDataType === "GridLength") {
        txtInput.title = "Separate sizes with commas, e.g. 80, Auto, *";
        txtInput.placeholder = "Auto, *";
    } else if (strDataType === "Thickness") {
        txtInput.title = "Left, top, right, bottom";
    } else if (strName === "Items") {
        txtInput.title = "Separate entries with |";
        txtInput.placeholder = "One | Two";
    } else if (strName === "Name") {
        txtInput.placeholder = "(No Name)";
    }
    if (strName === "Content" && getChildren(objControl).length > 0) {
        txtInput.disabled = true;
    }
    return txtInput;
}

function buildOptionList(arrOptions, strValue, strDefault, strTitle) {
    const cboOptions = document.createElement("select");
    cboOptions.title = strTitle;
    if (strDefault === "") {
        cboOptions.add(new Option("(none)", ""));
    }
    for (const strOption of arrOptions) {
        cboOptions.add(new Option(strOption, strOption));
    }
    cboOptions.value = strValue;
    return cboOptions;
}

function buildColorPicker(strName, txtInput) {
    const txtColor = document.createElement("input");
    txtColor.type = "color";
    txtColor.title = "Choose " + strName;
    txtColor.setAttribute("aria-label", txtColor.title);
    showColor(txtColor, txtInput.value);
    txtColor.onchange = function () {
        txtInput.value = txtColor.value.toUpperCase();
        txtInput.oninput();
        txtInput.onchange();
    };
    return txtColor;
}

function showColor(txtColor, strValue) {
    txtColor.style.backgroundColor = toCssColor(strValue);
    txtColor.value = toHexColor(strValue);
}

const objColorBrush = document.createElement("canvas").getContext("2d");

function toHexColor(strValue) {
    if (/^#[\da-f]{8}$/i.test(strValue)) {
        return "#" + strValue.slice(3).toLowerCase();
    }
    let strColor = toCssColor(strValue);
    if (/^#[\da-f]{4}$/i.test(strValue)) {
        strColor = "#" + strValue.slice(2);
    }
    // invalid color -> stays white
    objColorBrush.fillStyle = "white";
    objColorBrush.fillStyle = strColor;
    if (objColorBrush.fillStyle.startsWith("#")) {
        return objColorBrush.fillStyle;
    }
    return "#ffffff";
}

function connectInput(elInput, strName, strDefault, objControl, divRow, btnReset) {
    const strDataType = getDataType(strName, objControl);
    // typing = one undo step
    let blnSaved = false;

    elInput.oninput = function () {
        let strNew = elInput.value;
        if (strDataType === "Boolean") {
            strNew = "False";
            if (elInput.checked) {
                strNew = "True";
            }
        }
        if (strDataType !== "String") {
            strNew = strNew.trim();
        }

        const strError = checkValue(strName, strNew, strDataType, objControl, arrControls);
        divRow.classList.toggle("error", strError !== "");
        elInput.setAttribute("aria-invalid", strError !== "");
        if (strError) {
            showMessage(strName + " · " + strError);
            return;
        }

        if (!blnSaved) {
            saveState();
        }
        blnSaved = true;
        if (strNew === "") {
            delete objControl.objValues[strName];
        } else {
            objControl.objValues[strName] = strNew;
        }
        if (strName === "SelectedIndex") {
            delete objOpenTabs[objControl.intId];
        }
        btnReset.disabled = !(strName in objControl.objValues);
        if (strDataType === "Brush") {
            showColor(elInput.previousElementSibling, strNew || strDefault);
        }
        showPreview();
        showTree();
        showXaml();
        showHint();
    };

    elInput.onchange = function () {
        blnSaved = false;
        if (strName === "Orientation" && objControl.strType === "ScrollBar") {
            showProperties();
        }
    };

    elInput.onblur = function () {
        if (divRow.classList.contains("error")) {
            elInput.value = objControl.objValues[strName] || strDefault;
            divRow.classList.remove("error");
            elInput.setAttribute("aria-invalid", "false");
        }
        if (elInput.value === "" && elInput.type !== "date") {
            elInput.value = strDefault;
        }
        blnSaved = false;
    };

    elInput.onkeydown = function (evtKey) {
        if (evtKey.key === "Enter") {
            elInput.blur();
        }
    };
}

function showProperties() {
    const objControl = getSelected();
    divType.innerHTML = getIcon(objControl.strType) + objControl.strType;
    if (blnDesignOpen) {
        showDesign();
        return;
    }
    const objFields = getDefaults(objControl, findControl(objControl.intParent));
    const strSearch = txtPropertySearch.value.toLowerCase().trim();
    const intScroll = divFields.scrollTop;
    divFields.replaceChildren();
    if (objControl.strType === "TabControl" && !objControl.blnTemplate && !strSearch) {
        divFields.append(buildAddTabButton(objControl));
    }

    if (objControl !== objWindow && "name".includes(strSearch)) {
        divFields.append(buildField("Name", ""));
    }
    delete objFields.Name;

    if (blnAlphabetical) {
        addGroup("Properties", Object.keys(objFields).sort(), objFields, strSearch);
    } else {
        for (const strGroup in objGroups) {
            addGroup(strGroup, objGroups[strGroup], objFields, strSearch);
        }
        // everything that is left
        addGroup("Miscellaneous", Object.keys(objFields).sort(), objFields, strSearch);
    }
    if (divFields.children.length === 0) {
        divFields.textContent = "No matching properties.";
    }
    divFields.scrollTop = intScroll;
}

function addGroup(strGroup, arrNames, objFields, strSearch) {
    const detGroup = document.createElement("details");
    const elSummary = document.createElement("summary");
    elSummary.textContent = strGroup;
    detGroup.append(elSummary);
    detGroup.open = Boolean(strSearch || blnAlphabetical || objOpenGroups[strGroup]);
    detGroup.ontoggle = function () {
        if (!strSearch && !blnAlphabetical && detGroup.isConnected) {
            objOpenGroups[strGroup] = detGroup.open;
        }
    };

    for (const strName of arrNames) {
        if (strName in objFields && strName.toLowerCase().includes(strSearch)) {
            detGroup.append(buildField(strName, objFields[strName]));
            delete objFields[strName];
        }
    }
    if (detGroup.children.length > 1) {
        divFields.append(detGroup);
    }
}

function buildAddTabButton(objTabControl) {
    const btnAddTab = document.createElement("button");
    btnAddTab.id = "btnAddTab";
    btnAddTab.textContent = "+ Add TabItem";
    btnAddTab.onclick = function () {
        saveState();
        const objTab = addTab(objTabControl);
        selectControl(objTab.intId);
    };
    return btnAddTab;
}
