function toCssColor(strColor) {
    if (!strColor || strColor === "LinearGradientBrush") {
        return "";
    }
    // WPF: transparency first, CSS: last
    if (strColor.startsWith("#") && strColor.length === 9) {
        return "#" + strColor.slice(3) + strColor.slice(1, 3);
    }
    if (strColor.startsWith("#") && strColor.length === 5) {
        return "#" + strColor.slice(2) + strColor[1];
    }
    return strColor;
}

function toPixels(strNumber) {
    if (!strNumber || strNumber === "Auto" || strNumber === "Infinity") {
        return "";
    }
    return strNumber + "px";
}

// WPF: left, top, right, bottom
function toFourNumbers(strValue) {
    const arrNumbers = (strValue || "0").split(",").map(Number);
    if (arrNumbers.length === 1) {
        return [arrNumbers[0], arrNumbers[0], arrNumbers[0], arrNumbers[0]];
    }
    if (arrNumbers.length === 2) {
        return [arrNumbers[0], arrNumbers[1], arrNumbers[0], arrNumbers[1]];
    }
    return arrNumbers;
}

// CSS: top, right, bottom, left
function toCssSpacing(strValue) {
    const arrSides = toFourNumbers(strValue);
    return arrSides[1] + "px " + arrSides[2] + "px " + arrSides[3] + "px " + arrSides[0] + "px";
}

function toGridTemplate(strValues, objSizes) {
    let arrValues = [];
    if (objSizes) {
        arrValues = objSizes.arrSizes;
    } else if (strValues) {
        arrValues = strValues.split(",");
    } else {
        return "100%";
    }

    const arrTemplate = [];
    for (let intIndex = 0; intIndex < arrValues.length; intIndex++) {
        const strValue = arrValues[intIndex].trim();
        let dblMinimum = 0;
        if (objSizes) {
            dblMinimum = objSizes.arrMinimum[intIndex];
        }
        if (strValue === "Auto") {
            arrTemplate.push("minmax(" + dblMinimum + "px, auto)");
        } else if (strValue.endsWith("*")) {
            const strShare = strValue.slice(0, -1) || "1";
            arrTemplate.push("minmax(" + dblMinimum + "px, " + strShare + "fr)");
        } else {
            arrTemplate.push(Math.max(dblMinimum, Number(strValue)) + "px");
        }
    }
    return arrTemplate.join(" ");
}

function countDefinitions(objGrid, strGroup) {
    if (objGrid.objGridSizes[strGroup]) {
        return objGrid.objGridSizes[strGroup].arrSizes.length;
    }
    return (objGrid.objValues[strGroup] || "*").split(",").length;
}

// "_File" -> File (access key), "__" -> _
function removeAccessKey(strText) {
    const arrPieces = (strText || "").split("__");
    for (let intIndex = 0; intIndex < arrPieces.length; intIndex++) {
        if (arrPieces[intIndex].includes("_")) {
            arrPieces[intIndex] = arrPieces[intIndex].replace("_", "");
            break;
        }
    }
    return arrPieces.join("_");
}

const objCssAlignment = {
    Left: "start",
    Top: "start",
    Right: "end",
    Bottom: "end",
    Center: "center",
    Stretch: "stretch"
};

// Stretch + fixed size -> WPF centers
function toCssAlignment(strAlignment, strSize) {
    if (strAlignment === "Stretch" && toPixels(strSize)) {
        return "center";
    }
    return objCssAlignment[strAlignment] || "";
}

function applyLayout(divControl, objControl, objActual) {
    const objStyle = divControl.style;
    const objParent = findControl(objControl.intParent);
    objStyle.opacity = objActual.Opacity;
    if (objActual.IsEnabled === "False") {
        objStyle.opacity = Number(objActual.Opacity || 1) * 0.55;
    }
    if (objActual.Visibility === "Hidden") {
        objStyle.visibility = "hidden";
    }
    if (objActual.Visibility === "Collapsed") {
        divControl.hidden = true;
    }
    // TabItem: size only applies to the header
    if (objControl.strType === "TabItem") {
        return;
    }

    objStyle.width = toPixels(objActual.Width);
    objStyle.height = toPixels(objActual.Height);
    if (Number(objActual.MinWidth) > 0) {
        objStyle.minWidth = toPixels(objActual.MinWidth);
    }
    if (Number(objActual.MinHeight) > 0) {
        objStyle.minHeight = toPixels(objActual.MinHeight);
    }
    objStyle.maxWidth = toPixels(objActual.MaxWidth);
    objStyle.maxHeight = toPixels(objActual.MaxHeight);
    objStyle.margin = toCssSpacing(objActual.Margin);
    if (objActual.ClipToBounds === "True") {
        objStyle.overflow = "hidden";
    }
    objStyle.zIndex = objActual["Panel.ZIndex"] || "0";

    const strHorizontal = toCssAlignment(objActual.HorizontalAlignment, objActual.Width);
    const strVertical = toCssAlignment(objActual.VerticalAlignment, objActual.Height);
    objStyle.justifySelf = strHorizontal;
    objStyle.alignSelf = strVertical;

    if (objParent.strType === "Canvas") {
        applyCanvasPosition(objStyle, objActual);
    } else if (objParent.strType === "Grid") {
        objStyle.gridColumn = toGridCell(objParent, objActual, "Column");
        objStyle.gridRow = toGridCell(objParent, objActual, "Row");
    } else if (objParent.strType === "DockPanel") {
        if (["Top", "Bottom"].includes(objActual["DockPanel.Dock"])) {
            objStyle.alignSelf = strHorizontal;
        }
    } else if (arrContainers.includes(objParent.strType)) {
        if (getActualValues(objParent).Orientation === "Vertical") {
            objStyle.alignSelf = strHorizontal;
        }
    }
}

function applyCanvasPosition(objStyle, objActual) {
    objStyle.position = "absolute";
    objStyle.left = toPixels(objActual["Canvas.Left"]);
    objStyle.top = toPixels(objActual["Canvas.Top"]);
    if (!objStyle.left) {
        objStyle.right = toPixels(objActual["Canvas.Right"]);
    }
    if (!objStyle.top) {
        objStyle.bottom = toPixels(objActual["Canvas.Bottom"]);
    }
}

// index too large -> WPF uses the last cell
function toGridCell(objGrid, objActual, strDirection) {
    const intCount = countDefinitions(objGrid, strDirection + "Definitions");
    const intStart = Math.min(intCount, Number(objActual["Grid." + strDirection] || 0) + 1);
    const intWantedSpan = Number(objActual["Grid." + strDirection + "Span"] || 1);
    const intSpan = Math.min(intCount - intStart + 1, intWantedSpan);
    return intStart + " / span " + intSpan;
}

function applyText(divControl, objActual) {
    const objStyle = divControl.style;
    objStyle.fontFamily = objActual.FontFamily || "";
    objStyle.fontSize = toPixels(objActual.FontSize);
    objStyle.fontStyle = objActual.FontStyle || "";
    if (objActual.FontSize) {
        objStyle.lineHeight = Number(objActual.FontSize) * 1.33 + "px";
    }
    // Thin = 100 ... ExtraBlack = 950 (CSS: max. 900)
    const intWeight = objOptions.FontWeight.indexOf(objActual.FontWeight);
    if (intWeight >= 0) {
        objStyle.fontWeight = Math.min(900, (intWeight + 1) * 100);
    }
    objStyle.color = toCssColor(objActual.Foreground);
    objStyle.direction = "ltr";
    if (objActual.FlowDirection === "RightToLeft") {
        objStyle.direction = "rtl";
    }

    objStyle.whiteSpace = "pre";
    if (objActual.TextWrapping && objActual.TextWrapping !== "NoWrap") {
        objStyle.whiteSpace = "pre-wrap";
    }
    objStyle.textAlign = objActual.TextAlignment || "";
    if (objActual.TextDecorations === "Underline") {
        objStyle.textDecoration = "underline";
    }
    if (objActual.TextDecorations === "Strikethrough") {
        objStyle.textDecoration = "line-through";
    }
    if (objActual.TextDecorations === "OverLine") {
        objStyle.textDecoration = "overline";
    }
    if (objActual.TextTrimming && objActual.TextTrimming !== "None") {
        objStyle.textOverflow = "ellipsis";
    }
    if (objActual.CharacterCasing === "Upper") {
        objStyle.textTransform = "uppercase";
    }
    if (objActual.CharacterCasing === "Lower") {
        objStyle.textTransform = "lowercase";
    }

    const strHorizontal = objActual.TextAlignment || objActual.HorizontalContentAlignment;
    objStyle.justifyContent = objCssAlignment[strHorizontal] || "start";
    objStyle.alignItems = objCssAlignment[objActual.VerticalContentAlignment] || "start";
}

function drawCalendar(divControl, objActual) {
    const datSelected = new Date(objActual.SelectedDate + "T12:00:00");
    let datMonth = new Date((objActual.SelectedDate || objActual.DisplayDate) + "T12:00:00");
    // "Today" is not a date -> current day
    if (isNaN(datMonth)) {
        datMonth = new Date();
    }
    const strMonth = datMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    divControl.append("‹      " + strMonth + "      ›");

    const divDays = document.createElement("div");
    const arrWeekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
    const intFirstDay = objOptions.DayOfWeek.indexOf(objActual.FirstDayOfWeek);
    for (let intIndex = 0; intIndex < 7; intIndex++) {
        const spnWeekday = document.createElement("span");
        spnWeekday.textContent = arrWeekdays[(intFirstDay + intIndex) % 7];
        divDays.append(spnWeekday);
    }

    // 6 weeks, starting in the previous month
    const datDay = new Date(datMonth.getFullYear(), datMonth.getMonth(), 1);
    datDay.setDate(1 - (datDay.getDay() + 7 - intFirstDay) % 7);
    for (let intIndex = 0; intIndex < 42; intIndex++) {
        const spnDay = document.createElement("span");
        spnDay.textContent = datDay.getDate();
        if (datDay.getMonth() !== datMonth.getMonth()) {
            spnDay.style.opacity = "0.4";
        }
        if (datDay.toDateString() === datSelected.toDateString()) {
            spnDay.className = "marked";
        }
        divDays.append(spnDay);
        datDay.setDate(datDay.getDate() + 1);
    }
    divControl.append(divDays);
}

function drawRange(divControl, objActual, strType) {
    const blnVertical = objActual.Orientation === "Vertical";
    const dblMinimum = Number(objActual.Minimum);
    const dblRange = Number(objActual.Maximum) - dblMinimum;
    let dblShare = (Number(objActual.Value) - dblMinimum) / (dblRange || 1);
    dblShare = Math.min(1, Math.max(0, dblShare));

    const divBar = document.createElement("div");
    if (strType === "ProgressBar") {
        if (objActual.IsIndeterminate === "True") {
            dblShare = 0.4;
        }
        divBar.style.backgroundColor = toCssColor(objActual.Foreground);
        if (blnVertical) {
            divBar.style.height = 100 * dblShare + "%";
        } else {
            divBar.style.width = 100 * dblShare + "%";
        }
    } else if (strType === "Slider") {
        if (objActual.IsDirectionReversed === "True") {
            dblShare = 1 - dblShare;
        }
        // minus 10px handle -> stays visible
        const strPosition = "calc((100% - 10px) * " + dblShare + ")";
        if (blnVertical) {
            divBar.style.bottom = strPosition;
        } else {
            divBar.style.left = strPosition;
        }
    } else {
        // handle = 28%, arrows = 17px each
        const strPosition = "calc(17px + (72% - 34px) * " + dblShare + ")";
        const spnBack = document.createElement("span");
        const spnForward = document.createElement("span");
        if (blnVertical) {
            divBar.style.top = strPosition;
            spnBack.textContent = "▴";
            spnForward.textContent = "▾";
        } else {
            divBar.style.left = strPosition;
            spnBack.textContent = "◂";
            spnForward.textContent = "▸";
        }
        divControl.append(spnBack, spnForward);
    }
    divControl.classList.toggle("vertical", blnVertical);
    divControl.append(divBar);
}

function buildCaption(strText) {
    const spnCaption = document.createElement("span");
    spnCaption.className = "caption";
    spnCaption.textContent = strText;
    return spnCaption;
}

function drawGroupBox(divControl, objActual) {
    const divFrame = document.createElement("div");
    divFrame.className = "groupFrame";
    divFrame.style.borderColor = toCssColor(objActual.BorderBrush);
    divFrame.style.borderWidth = toCssSpacing(objActual.BorderThickness);
    divFrame.style.backgroundColor = toCssColor(objActual.Background);
    divControl.append(divFrame, buildCaption(removeAccessKey(objActual.Header)), objActual.Content);

    const arrPadding = toFourNumbers(objActual.Padding);
    arrPadding[0] += 6;
    arrPadding[1] += 17;
    arrPadding[2] += 6;
    arrPadding[3] += 6;
    divControl.style.borderWidth = "0";
    divControl.style.backgroundColor = "";
    divControl.style.padding = toCssSpacing(arrPadding.join(","));
}

function drawExpander(divControl, objControl, objActual) {
    // something inside selected -> keep open
    const blnEditing = intSelected !== objControl.intId && containsSelected(objControl);
    const blnOpen = objActual.IsExpanded === "True" || blnEditing;
    let strArrow = "⌄  ";
    if (blnOpen) {
        strArrow = "⌃  ";
    }
    divControl.append(buildCaption(strArrow + removeAccessKey(objActual.Header)));
    if (blnOpen) {
        divControl.append(objActual.Content);
    }
    divControl.classList.toggle("collapsed", !blnOpen);

    const arrPadding = toFourNumbers(objActual.Padding);
    arrPadding[1] += 24;
    divControl.style.padding = toCssSpacing(arrPadding.join(","));
}

function drawCheckBox(divControl, objActual, strType) {
    const spnMark = document.createElement("span");
    spnMark.style.backgroundColor = toCssColor(objActual.Background);
    spnMark.style.borderColor = toCssColor(objActual.BorderBrush);
    if (objActual.IsChecked === "True" && strType === "RadioButton") {
        spnMark.textContent = "●";
    } else if (objActual.IsChecked === "True") {
        spnMark.textContent = "✓";
    } else if (objActual.IsChecked === "{x:Null}") {
        spnMark.textContent = "−";
    }
    divControl.append(spnMark, removeAccessKey(objActual.Content));
    divControl.style.borderWidth = "0";
    divControl.style.background = "transparent";
}

function drawList(divControl, objActual, strType, arrTexts) {
    for (let intIndex = 0; intIndex < arrTexts.length; intIndex++) {
        const spnItem = document.createElement("span");
        spnItem.textContent = arrTexts[intIndex];
        if (strType === "Menu") {
            spnItem.textContent = removeAccessKey(arrTexts[intIndex]);
        }
        if (intIndex === Number(objActual.SelectedIndex)) {
            spnItem.className = "marked";
        }
        divControl.append(spnItem);
    }
}

function drawScrollViewer(divControl, objActual) {
    const objStyle = divControl.style;
    const objOverflow = { Disabled: "hidden", Hidden: "hidden", Visible: "scroll", Auto: "auto" };
    objStyle.overflowX = objOverflow[objActual.HorizontalScrollBarVisibility];
    objStyle.overflowY = objOverflow[objActual.VerticalScrollBarVisibility];
    objStyle.gridTemplateColumns = "minmax(100%, auto)";
    objStyle.gridTemplateRows = "minmax(100%, auto)";
    if (objActual.HorizontalScrollBarVisibility === "Disabled") {
        objStyle.gridTemplateColumns = "minmax(0, 1fr)";
    }
    if (objActual.VerticalScrollBarVisibility === "Disabled") {
        objStyle.gridTemplateRows = "minmax(0, 1fr)";
    }
    divControl.textContent = objActual.Content;
}

function drawShape(divControl, objActual, strType) {
    const objStyle = divControl.style;
    objStyle.backgroundColor = toCssColor(objActual.Fill);
    objStyle.borderColor = toCssColor(objActual.Stroke) || "transparent";
    objStyle.borderWidth = toPixels(objActual.StrokeThickness);
    if (strType === "Ellipse") {
        objStyle.borderRadius = "50%";
    } else {
        objStyle.borderRadius = toPixels(objActual.RadiusX) + " / " + toPixels(objActual.RadiusY);
    }
}

function drawContent(divControl, objControl, objActual) {
    const strType = objControl.strType;
    const objStyle = divControl.style;
    const objSizes = objControl.objGridSizes;
    let arrTexts = objControl.arrTexts;
    if (objActual.Items) {
        arrTexts = splitItems(objActual.Items);
    }
    if (strType !== "TabItem") {
        objStyle.backgroundColor = toCssColor(objActual.Background);
        objStyle.borderColor = toCssColor(objActual.BorderBrush) || "transparent";
        objStyle.borderWidth = toCssSpacing(objActual.BorderThickness);
        objStyle.padding = toCssSpacing(objActual.Padding);
    }

    switch (strType) {
        case "Grid":
            objStyle.display = "grid";
            objStyle.gridTemplateColumns = toGridTemplate(objActual.ColumnDefinitions, objSizes.ColumnDefinitions);
            objStyle.gridTemplateRows = toGridTemplate(objActual.RowDefinitions, objSizes.RowDefinitions);
            if (objActual.ShowGridLines === "True") {
                divControl.classList.add("gridLines");
            }
            break;
        case "StackPanel":
        case "ToolBarPanel":
        case "ToolBarTray":
        case "WrapPanel":
            objStyle.flexDirection = "row";
            if (objActual.Orientation === "Vertical") {
                objStyle.flexDirection = "column";
            }
            if (strType === "WrapPanel") {
                objStyle.flexWrap = "wrap";
            }
            break;
        case "ScrollViewer":
            drawScrollViewer(divControl, objActual);
            break;
        case "ContentControl":
        case "TabItem":
            divControl.textContent = objActual.Content;
            break;
        case "Button":
        case "Label":
            divControl.textContent = removeAccessKey(objActual.Content);
            break;
        case "TextBlock":
        case "TextBox":
            divControl.textContent = objActual.Text || objControl.strFormattedText;
            break;
        case "CheckBox":
        case "RadioButton":
            drawCheckBox(divControl, objActual, strType);
            break;
        case "Border":
            objStyle.borderRadius = toFourNumbers(objActual.CornerRadius).join("px ") + "px";
            break;
        case "Rectangle":
        case "Ellipse":
            drawShape(divControl, objActual, strType);
            break;
        case "Calendar":
            drawCalendar(divControl, objActual);
            break;
        case "DatePicker":
            divControl.textContent = objActual.SelectedDate || "Select a date";
            break;
        case "ComboBox":
            divControl.textContent = arrTexts[Number(objActual.SelectedIndex)] || objActual.Text;
            break;
        case "GroupBox":
            drawGroupBox(divControl, objActual);
            break;
        case "Expander":
            drawExpander(divControl, objControl, objActual);
            break;
        case "ProgressBar":
        case "ScrollBar":
        case "Slider":
            drawRange(divControl, objActual, strType);
            break;
        case "ListBox":
        case "ListView":
        case "TreeView":
        case "StatusBar":
        case "Menu":
            drawList(divControl, objActual, strType, arrTexts);
            break;
        case "WebBrowser":
        case "WindowsFormsHost":
        case "Frame":
        case "DocumentViewer":
        case "Image":
        case "MediaElement":
            divControl.classList.add("placeholder");
            divControl.innerHTML = getIcon(strType);
            divControl.append(objActual.Source || strType);
            break;
    }
    if (arrContainers.includes(strType) || arrSingleContainers.includes(strType)) {
        divControl.classList.add("container");
        objStyle.alignItems = "stretch";
        objStyle.justifyContent = "start";
    }
}

function drawControl(objControl) {
    const divControl = document.createElement("div");
    const objActual = getActualValues(objControl);
    divControl.id = "control" + objControl.intId;
    divControl.dataset.id = objControl.intId;
    divControl.className = "control " + objControl.strType;
    applyLayout(divControl, objControl, objActual);
    applyText(divControl, objActual);
    drawContent(divControl, objControl, objActual);
    applyDesign(divControl, objControl, objActual);

    if (objControl.strType === "TabControl") {
        drawTabs(divControl, objControl, objActual);
    } else if (objControl.strType === "DockPanel") {
        drawDockPanel(divControl, objControl, objActual);
    } else {
        for (const objPiece of orderContent(objControl)) {
            const divChild = drawPiece(objPiece, objControl);
            if (divChild) {
                divControl.append(divChild);
            }
        }
    }
    return divControl;
}

function drawPiece(objPiece, objParent) {
    if (!objPiece.strXml) {
        return drawControl(objPiece);
    }
    if (objPiece.objCustom) {
        return drawCustomElement(objPiece.objCustom, objParent);
    }
    return null;
}

const objFlexDirections = { Left: "row", Right: "row-reverse", Top: "column", Bottom: "column-reverse" };

// objOpenTabs[5] = 7 -> TabControl 5 shows TabItem 7
let objOpenTabs = {};

function findOpenTab(objTabControl, arrTabs) {
    for (const objTab of arrTabs) {
        if (objTab.intId === objOpenTabs[objTabControl.intId]) {
            return objTab;
        }
    }
    const objTabByIndex = arrTabs[Number(objTabControl.objValues.SelectedIndex)];
    if (objTabByIndex) {
        return objTabByIndex;
    }
    for (const objTab of arrTabs) {
        if (objTab.objExtra.IsSelected === "True") {
            return objTab;
        }
    }
    return arrTabs[0];
}

function drawTabs(divControl, objTabControl, objActual) {
    const arrTabs = getChildren(objTabControl);
    if (arrTabs.length === 0) {
        return;
    }
    const objOpenTab = findOpenTab(objTabControl, arrTabs);
    divControl.style.alignItems = "stretch";
    divControl.style.justifyContent = "start";
    divControl.style.flexDirection = objFlexDirections[objActual.TabStripPlacement];

    const divTabStrip = document.createElement("div");
    divTabStrip.className = "tabStrip";
    if (["Left", "Right"].includes(objActual.TabStripPlacement)) {
        divTabStrip.style.flexDirection = "column";
    }
    divControl.append(divTabStrip);
    for (const objTab of arrTabs) {
        divTabStrip.append(buildTabHeader(objTabControl, objTab, objOpenTab));
        const divPage = drawControl(objTab);
        if (objTab !== objOpenTab) {
            divPage.hidden = true;
        }
        divControl.append(divPage);
    }
}

function buildTabHeader(objTabControl, objTab, objOpenTab) {
    const btnTab = document.createElement("button");
    btnTab.textContent = removeAccessKey(objTab.objValues.Header) || "Tab";
    if (objTabControl.blnTemplate) {
        btnTab.textContent = "Preview";
    }
    btnTab.style.backgroundColor = toCssColor(objTab.objValues.Background);
    btnTab.style.color = toCssColor(objTab.objValues.Foreground);
    btnTab.setAttribute("aria-pressed", objTab === objOpenTab);
    // keyboard only, mouse -> designer.js
    btnTab.dataset.tab = objTab.intId;
    btnTab.onclick = function () {
        objOpenTabs[objTabControl.intId] = objTab.intId;
        selectControl(objTabControl.intId);
    };
    return btnTab;
}

function drawCustomElement(objCustom, objParent) {
    if (objCustom.strType === "Line" && objParent.strType === "Canvas") {
        return drawLine(objCustom.objValues);
    }
    const divCustom = document.createElement("div");
    divCustom.className = "customElement";
    const objPlace = { intParent: objParent.intId, strType: objCustom.strType };
    applyLayout(divCustom, objPlace, objCustom.objValues);
    const elName = document.createElement("strong");
    elName.textContent = objCustom.strType;
    divCustom.append(elName, "Preview unavailable · XAML preserved");
    return divCustom;
}

function drawLine(objValues) {
    const divLine = document.createElement("div");
    const dblWidth = Number(objValues.X2 || 0) - Number(objValues.X1 || 0);
    const dblHeight = Number(objValues.Y2 || 0) - Number(objValues.Y1 || 0);
    divLine.style.position = "absolute";
    divLine.style.left = toPixels(objValues.X1 || "0");
    divLine.style.top = toPixels(objValues.Y1 || "0");
    divLine.style.width = Math.hypot(dblWidth, dblHeight) + "px";
    divLine.style.height = toPixels(objValues.StrokeThickness || "1");
    divLine.style.backgroundColor = toCssColor(objValues.Stroke);
    divLine.style.transformOrigin = "left center";
    divLine.style.transform = "rotate(" + Math.atan2(dblHeight, dblWidth) + "rad)";
    return divLine;
}

function drawDockPanel(divPanel, objPanel, objActual) {
    const arrPieces = [];
    for (const objPiece of orderContent(objPanel)) {
        if (!objPiece.strXml || objPiece.objCustom) {
            arrPieces.push(objPiece);
        }
    }

    let divRemaining = divPanel;
    for (let intIndex = 0; intIndex < arrPieces.length; intIndex++) {
        const objPiece = arrPieces[intIndex];
        const divChild = drawPiece(objPiece, objPanel);
        let objChildActual = null;
        if (objPiece.objCustom) {
            objChildActual = objPiece.objCustom.objValues;
        } else {
            objChildActual = getActualValues(objPiece);
        }
        divRemaining.append(divChild);

        if (intIndex === arrPieces.length - 1 && objActual.LastChildFill === "True") {
            divRemaining.style.display = "grid";
            divRemaining.style.gridTemplate = "minmax(0, 1fr) / minmax(0, 1fr)";
            divChild.style.alignSelf = toCssAlignment(objChildActual.VerticalAlignment, objChildActual.Height);
        } else {
            divRemaining.style.flexDirection = objFlexDirections[objChildActual["DockPanel.Dock"] || "Left"];
            const divNext = document.createElement("div");
            divNext.className = "remaining";
            divRemaining.append(divNext);
            divRemaining = divNext;
        }
    }
}

function drawGridLines() {
    for (const divGrid of divContent.querySelectorAll(".gridLines")) {
        const objStyle = getComputedStyle(divGrid);
        const intColumns = objStyle.gridTemplateColumns.split(" ").length;
        const intRows = objStyle.gridTemplateRows.split(" ").length;
        for (let intColumn = 2; intColumn <= intColumns; intColumn++) {
            const divLine = document.createElement("div");
            divLine.style.gridArea = "1 / " + intColumn + " / -1 / auto";
            divLine.style.borderLeft = "1px dashed #8f91a9";
            divGrid.append(divLine);
        }
        for (let intRow = 2; intRow <= intRows; intRow++) {
            const divLine = document.createElement("div");
            divLine.style.gridArea = intRow + " / 1 / auto / -1";
            divLine.style.borderTop = "1px dashed #8f91a9";
            divGrid.append(divLine);
        }
    }
}

// title bar = 40px
function showWindow() {
    const objValues = objWindow.objValues;
    const divWindow = getElement("divWindow");
    const blnTitleBar = objWindow.strType === "Window" && objValues.WindowStyle !== "None";
    const dblWidth = Number(objValues.Width) || Number(objValues["d:DesignWidth"]) || 800;
    const dblHeight = Number(objValues.Height) || Number(objValues["d:DesignHeight"]) || 450;
    const strWidth = Math.max(50, dblWidth) + "px";
    const strHeight = Math.max(50, dblHeight) + "px";
    const blnNewSize = divWindow.style.width !== strWidth || divWindow.style.height !== strHeight;

    divWindow.style.width = strWidth;
    divWindow.style.height = strHeight;
    divWindow.style.backgroundColor = toCssColor(objValues.Background) || "white";
    divWindow.classList.toggle("selected", intSelected === intWindowId);
    getElement("divTitleBar").hidden = !blnTitleBar;
    divSurface.style.height = "100%";
    if (blnTitleBar) {
        divSurface.style.height = "calc(100% - 40px)";
    }
    getElement("spnTitle").textContent = objValues.Title || "";

    txtClass.value = objValues["x:Class"] || "";
    const strFile = (txtClass.value.split(".").pop() || objWindow.strType) + ".xaml";
    getElement("spnFile").textContent = strFile;
    document.title = "XAML Editor · " + strFile;
    if (blnNewSize) {
        fitWindow();
    }
}
