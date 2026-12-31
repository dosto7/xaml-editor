// design = shared Style in the XAML

const objStates = {
    Button: ["Normal", "Hover", "Pressed", "Disabled"],
    TextBox: ["Normal", "Hover", "Focused", "Disabled"],
    Border: ["Normal", "Hover"]
};

const objTriggers = {
    Normal: { strTitle: "Normal", strProperty: "", strValue: "" },
    Hover: { strTitle: "Mouse over", strProperty: "IsMouseOver", strValue: "True" },
    Pressed: { strTitle: "Pressed", strProperty: "IsPressed", strValue: "True" },
    Focused: { strTitle: "Focused", strProperty: "IsKeyboardFocused", strValue: "True" },
    Disabled: { strTitle: "Disabled", strProperty: "IsEnabled", strValue: "False" }
};

const objGradients = {
    Vertical: { strEndPoint: "0,1", strCss: "to bottom" },
    Horizontal: { strEndPoint: "1,0", strCss: "to right" },
    Diagonal: { strEndPoint: "1,1", strCss: "to bottom right" }
};

let blnDesignOpen = false;
let strState = "Normal";

function newDesign(strName, strType) {
    const objColors = {};
    for (const strEntry of objStates[strType]) {
        // empty -> same as Normal
        objColors[strEntry] = { strBackground: "", strBorder: "", strText: "" };
    }
    return {
        strName: strName,
        strType: strType,
        objColors: objColors,
        dblCornerRadius: 6,
        dblBorderWidth: 1,
        dblPaddingX: 0,
        dblPaddingY: 0,
        blnGradient: false,
        strSecondColor: "White",
        strDirection: "Vertical",
        blnShadow: false,
        strShadowColor: "Black",
        dblShadowBlur: 12,
        dblShadowDistance: 3,
        dblShadowOpacity: 0.3
    };
}

function findDesign(strName, objSearchedWindow) {
    for (const objDesign of objSearchedWindow.arrDesigns) {
        if (objDesign.strName === strName) {
            return objDesign;
        }
    }
    return null;
}

function getDesignOf(objControl) {
    const strStyle = getStyleName(objControl.objExtra.Style);
    if (!strStyle.startsWith("Key ")) {
        return null;
    }
    const objDesign = findDesign(strStyle.slice("Key ".length), objWindow);
    if (objDesign && objDesign.strType === objControl.strType) {
        return objDesign;
    }
    return null;
}

function toStyleReference(strName) {
    return "{StaticResource " + strName + "}";
}

function createDesignFrom(strName, objControl) {
    const objActual = getActualValues(objControl);
    const objDesign = newDesign(strName, objControl.strType);
    const objColors = objDesign.objColors;
    const arrPadding = toFourNumbers(objActual.Padding);
    objColors.Normal.strBackground = getValidColor(objActual.Background, "White");
    objColors.Normal.strBorder = getValidColor(objActual.BorderBrush, "#ABADB3");
    objDesign.dblBorderWidth = toFourNumbers(objActual.BorderThickness)[0];
    objDesign.dblPaddingX = arrPadding[0];
    objDesign.dblPaddingY = arrPadding[1];

    if (objControl.strType === "Border") {
        objDesign.dblCornerRadius = toFourNumbers(objActual.CornerRadius)[0] || 6;
    } else {
        objColors.Normal.strText = getValidColor(objActual.Foreground, "Black");
    }
    if (objControl.strType === "Button") {
        matchStates(objDesign);
    }
    if (objControl.strType === "TextBox") {
        // colors of the Windows theme
        objColors.Hover.strBorder = "#7EB4EA";
        objColors.Focused.strBorder = "#569DE5";
        objColors.Disabled.strBackground = "#F4F4F4";
        objColors.Disabled.strText = "#838383";
    }
    return objDesign;
}

function getValidColor(strColor, strReplacement) {
    if (!strColor || checkColor(strColor) !== "") {
        return strReplacement;
    }
    return strColor;
}

function matchStates(objDesign) {
    const objColors = objDesign.objColors;
    const strBackground = objColors.Normal.strBackground;
    let strTarget = "Black";
    if (isDark(strBackground)) {
        strTarget = "White";
    }
    objColors.Hover = {
        strBackground: mixColors(strBackground, strTarget, 0.12),
        strBorder: "",
        strText: ""
    };
    objColors.Pressed = {
        strBackground: mixColors(strBackground, "Black", 0.22),
        strBorder: mixColors(objColors.Normal.strBorder, "Black", 0.22),
        strText: ""
    };
    objColors.Disabled = { strBackground: "#F4F4F4", strBorder: "#ADB2B5", strText: "#838383" };
}

function getColorParts(strColor) {
    const strHex = toHexColor(strColor);
    return [
        parseInt(strHex.slice(1, 3), 16),
        parseInt(strHex.slice(3, 5), 16),
        parseInt(strHex.slice(5, 7), 16)
    ];
}

function isDark(strColor) {
    const arrParts = getColorParts(strColor);
    // green looks brighter than blue
    return arrParts[0] * 0.3 + arrParts[1] * 0.59 + arrParts[2] * 0.11 < 150;
}

function mixColors(strFirst, strSecond, dblShare) {
    const arrFirst = getColorParts(strFirst);
    const arrSecond = getColorParts(strSecond);
    let strResult = "#";
    for (let intIndex = 0; intIndex < 3; intIndex++) {
        const dblValue = arrFirst[intIndex] * (1 - dblShare) + arrSecond[intIndex] * dblShare;
        strResult += Math.round(dblValue).toString(16).padStart(2, "0");
    }
    return strResult.toUpperCase();
}

function writeDesign(objDesign, strIndent) {
    const strInner = strIndent + "    ";
    const objNormal = objDesign.objColors.Normal;
    const arrLines = [
        strIndent + '<Style x:Key="' + objDesign.strName + '" TargetType="' + objDesign.strType + '">'
    ];

    if (objDesign.blnGradient) {
        arrLines.push(...writeGradient(objDesign, strInner));
    } else {
        arrLines.push(strInner + writeSetter("Background", objNormal.strBackground));
    }
    arrLines.push(strInner + writeSetter("BorderBrush", objNormal.strBorder));
    if (objNormal.strText) {
        arrLines.push(strInner + writeSetter("Foreground", objNormal.strText));
    }
    arrLines.push(strInner + writeSetter("BorderThickness", objDesign.dblBorderWidth));
    arrLines.push(strInner + writeSetter("Padding", objDesign.dblPaddingX + "," + objDesign.dblPaddingY));
    if (objDesign.blnShadow) {
        arrLines.push(...writeShadow(objDesign, strInner));
    }

    // round corners: Border has them, Button and TextBox need a template
    if (objDesign.strType === "Border") {
        arrLines.push(strInner + writeSetter("CornerRadius", objDesign.dblCornerRadius));
        arrLines.push(...writeTriggers(objDesign, "Style.Triggers", strInner));
    } else {
        arrLines.push(...writeTemplate(objDesign, strInner));
    }
    arrLines.push(strIndent + "</Style>");
    return arrLines.join("\n");
}

function writeSetter(strProperty, strValue) {
    return '<Setter Property="' + strProperty + '" Value="' + strValue + '" />';
}

function writeGradient(objDesign, strIndent) {
    const strEndPoint = objGradients[objDesign.strDirection].strEndPoint;
    const strFirstColor = objDesign.objColors.Normal.strBackground;
    return [
        strIndent + '<Setter Property="Background">',
        strIndent + "    <Setter.Value>",
        strIndent + '        <LinearGradientBrush StartPoint="0,0" EndPoint="' + strEndPoint + '">',
        strIndent + '            <GradientStop Color="' + strFirstColor + '" Offset="0" />',
        strIndent + '            <GradientStop Color="' + objDesign.strSecondColor + '" Offset="1" />',
        strIndent + "        </LinearGradientBrush>",
        strIndent + "    </Setter.Value>",
        strIndent + "</Setter>"
    ];
}

// 270 = shadow falls down
function writeShadow(objDesign, strIndent) {
    return [
        strIndent + '<Setter Property="Effect">',
        strIndent + "    <Setter.Value>",
        strIndent + '        <DropShadowEffect Color="' + objDesign.strShadowColor + '" Direction="270"',
        strIndent + '            BlurRadius="' + objDesign.dblShadowBlur
            + '" ShadowDepth="' + objDesign.dblShadowDistance
            + '" Opacity="' + objDesign.dblShadowOpacity + '" />',
        strIndent + "    </Setter.Value>",
        strIndent + "</Setter>"
    ];
}

function writeTemplate(objDesign, strIndent) {
    const strInner = strIndent + "            ";
    const arrLines = [
        strIndent + '<Setter Property="Template">',
        strIndent + "    <Setter.Value>",
        strIndent + '        <ControlTemplate TargetType="' + objDesign.strType + '">',
        strInner + '<Border x:Name="border" CornerRadius="' + objDesign.dblCornerRadius + '"',
        strInner + '    Background="{TemplateBinding Background}"',
        strInner + '    BorderBrush="{TemplateBinding BorderBrush}"'
    ];
    if (objDesign.strType === "Button") {
        arrLines.push(
            strInner + '    BorderThickness="{TemplateBinding BorderThickness}"',
            strInner + '    Padding="{TemplateBinding Padding}">',
            strInner + '    <ContentPresenter RecognizesAccessKey="True"',
            strInner + '        HorizontalAlignment="{TemplateBinding HorizontalContentAlignment}"',
            strInner + '        VerticalAlignment="{TemplateBinding VerticalContentAlignment}" />'
        );
    } else {
        // PART_ContentHost: required by WPF, shows the text
        arrLines.push(
            strInner + '    BorderThickness="{TemplateBinding BorderThickness}">',
            strInner + '    <ScrollViewer x:Name="PART_ContentHost" Focusable="False"',
            strInner + '        HorizontalScrollBarVisibility="Hidden" VerticalScrollBarVisibility="Hidden" />'
        );
    }
    arrLines.push(strInner + "</Border>");
    arrLines.push(...writeTriggers(objDesign, "ControlTemplate.Triggers", strInner));
    arrLines.push(
        strIndent + "        </ControlTemplate>",
        strIndent + "    </Setter.Value>",
        strIndent + "</Setter>"
    );
    return arrLines;
}

function writeTriggers(objDesign, strGroup, strIndent) {
    let strSetterStart = '<Setter TargetName="border" ';
    if (objDesign.strType === "Border") {
        strSetterStart = "<Setter ";
    }

    const arrLines = [];
    for (const strEntry of objStates[objDesign.strType]) {
        const objColors = objDesign.objColors[strEntry];
        const arrSetters = [];
        if (objColors.strBackground) {
            arrSetters.push(writeSetter("Background", objColors.strBackground).replace("<Setter ", strSetterStart));
        }
        if (objColors.strBorder) {
            arrSetters.push(writeSetter("BorderBrush", objColors.strBorder).replace("<Setter ", strSetterStart));
        }
        if (objColors.strText) {
            arrSetters.push(writeSetter("Foreground", objColors.strText));
        }
        if (strEntry === "Normal" || arrSetters.length === 0) {
            continue;
        }

        const objTrigger = objTriggers[strEntry];
        const strCondition = 'Property="' + objTrigger.strProperty + '" Value="' + objTrigger.strValue + '"';
        arrLines.push(strIndent + "    <Trigger " + strCondition + ">");
        for (const strSetter of arrSetters) {
            arrLines.push(strIndent + "        " + strSetter);
        }
        arrLines.push(strIndent + "    </Trigger>");
    }
    if (arrLines.length === 0) {
        return [];
    }
    return [strIndent + "<" + strGroup + ">", ...arrLines, strIndent + "</" + strGroup + ">"];
}

// create the style again and compare -> different = keep XML
function readDesign(elStyle) {
    const strName = elStyle.getAttributeNS(strXamlNamespace, "Key") || "";
    const strType = elStyle.getAttribute("TargetType");
    if (elStyle.localName !== "Style" || !Object.hasOwn(objStates, strType)) {
        return null;
    }
    if (!strName || checkName(strName, null, []) !== "") {
        return null;
    }

    const objDesign = newDesign(strName, strType);
    const objNormal = objDesign.objColors.Normal;
    objNormal.strBackground = readSetter(elStyle, "Background");
    objNormal.strBorder = readSetter(elStyle, "BorderBrush");
    objNormal.strText = readSetter(elStyle, "Foreground");
    objDesign.dblBorderWidth = Number(readSetter(elStyle, "BorderThickness"));
    const arrPadding = readSetter(elStyle, "Padding").split(",").map(Number);
    objDesign.dblPaddingX = arrPadding[0];
    objDesign.dblPaddingY = arrPadding[1];

    const elBorder = elStyle.getElementsByTagNameNS(strWpfNamespace, "Border")[0];
    if (elBorder) {
        objDesign.dblCornerRadius = Number(elBorder.getAttribute("CornerRadius"));
    } else {
        objDesign.dblCornerRadius = Number(readSetter(elStyle, "CornerRadius"));
    }

    readGradient(elStyle, objDesign);
    readShadow(elStyle, objDesign);
    for (const elTrigger of elStyle.getElementsByTagNameNS(strWpfNamespace, "Trigger")) {
        for (const strEntry of objStates[strType]) {
            if (objTriggers[strEntry].strProperty === elTrigger.getAttribute("Property")) {
                objDesign.objColors[strEntry] = {
                    strBackground: readSetter(elTrigger, "Background"),
                    strBorder: readSetter(elTrigger, "BorderBrush"),
                    strText: readSetter(elTrigger, "Foreground")
                };
            }
        }
    }
    if (!isValidDesign(objDesign)) {
        return null;
    }
    const elNewStyle = parseXml(writeDesign(objDesign, "")).firstElementChild;
    if (!isEqual(elStyle, elNewStyle)) {
        return null;
    }
    return objDesign;
}

function readSetter(elParent, strProperty) {
    for (const elSetter of elParent.children) {
        if (elSetter.localName === "Setter" && elSetter.getAttribute("Property") === strProperty) {
            return elSetter.getAttribute("Value") || "";
        }
    }
    return "";
}

function readGradient(elStyle, objDesign) {
    const elGradient = elStyle.getElementsByTagNameNS(strWpfNamespace, "LinearGradientBrush")[0];
    if (!elGradient || elGradient.children.length !== 2) {
        return;
    }
    objDesign.blnGradient = true;
    objDesign.objColors.Normal.strBackground = elGradient.children[0].getAttribute("Color") || "";
    objDesign.strSecondColor = elGradient.children[1].getAttribute("Color") || "";
    for (const strDirection in objGradients) {
        if (objGradients[strDirection].strEndPoint === elGradient.getAttribute("EndPoint")) {
            objDesign.strDirection = strDirection;
        }
    }
}

function readShadow(elStyle, objDesign) {
    const elShadow = elStyle.getElementsByTagNameNS(strWpfNamespace, "DropShadowEffect")[0];
    if (!elShadow) {
        return;
    }
    objDesign.blnShadow = true;
    objDesign.strShadowColor = elShadow.getAttribute("Color") || "";
    objDesign.dblShadowBlur = Number(elShadow.getAttribute("BlurRadius"));
    objDesign.dblShadowDistance = Number(elShadow.getAttribute("ShadowDepth"));
    objDesign.dblShadowOpacity = Number(elShadow.getAttribute("Opacity"));
}

function isValidDesign(objDesign) {
    for (const strField in objDesign) {
        // !(x >= 0) -> also finds NaN
        if (strField.startsWith("dbl") && !(objDesign[strField] >= 0)) {
            return false;
        }
    }
    if (objDesign.dblShadowOpacity > 1) {
        return false;
    }

    const objNormal = objDesign.objColors.Normal;
    const arrRequired = [
        objNormal.strBackground, objNormal.strBorder, objDesign.strSecondColor, objDesign.strShadowColor
    ];
    if (objDesign.strType !== "Border") {
        arrRequired.push(objNormal.strText);
    }
    for (const strColor of arrRequired) {
        if (checkColor(strColor) !== "") {
            return false;
        }
    }
    for (const strEntry in objDesign.objColors) {
        for (const strColor of Object.values(objDesign.objColors[strEntry])) {
            if (strColor && checkColor(strColor) !== "") {
                return false;
            }
        }
    }
    return true;
}

function isEqual(elFirst, elSecond) {
    if (elFirst.nodeName !== elSecond.nodeName) {
        return false;
    }
    if (elFirst.attributes.length !== elSecond.attributes.length) {
        return false;
    }
    if (elFirst.children.length !== elSecond.children.length) {
        return false;
    }
    if (getDirectText(elFirst) !== getDirectText(elSecond) || getComments(elFirst).length > 0) {
        return false;
    }
    for (const objAttribute of elFirst.attributes) {
        if (elSecond.getAttribute(objAttribute.name) !== objAttribute.value) {
            return false;
        }
    }
    for (let intIndex = 0; intIndex < elFirst.children.length; intIndex++) {
        if (!isEqual(elFirst.children[intIndex], elSecond.children[intIndex])) {
            return false;
        }
    }
    return true;
}

function getDesignValues(objDesign) {
    const objNormal = objDesign.objColors.Normal;
    const objValues = {
        Background: objNormal.strBackground,
        BorderBrush: objNormal.strBorder,
        BorderThickness: String(objDesign.dblBorderWidth),
        Padding: objDesign.dblPaddingX + "," + objDesign.dblPaddingY
    };
    if (objDesign.blnGradient) {
        objValues.Background = "LinearGradientBrush";
    }
    if (objDesign.strType === "Border") {
        objValues.CornerRadius = String(objDesign.dblCornerRadius);
    } else {
        objValues.Foreground = objNormal.strText;
    }
    return objValues;
}

// objLocal = values set on the control
function drawDesign(divControl, objDesign, strShownState, objLocal) {
    const objStyle = divControl.style;
    if (!objLocal.CornerRadius) {
        objStyle.borderRadius = objDesign.dblCornerRadius + "px";
    }
    if (objDesign.blnGradient && !objLocal.Background) {
        const strFirstColor = toCssColor(objDesign.objColors.Normal.strBackground);
        const strSecondColor = toCssColor(objDesign.strSecondColor);
        const strDirection = objGradients[objDesign.strDirection].strCss;
        objStyle.backgroundImage = "linear-gradient(" + [strDirection, strFirstColor, strSecondColor].join(", ") + ")";
        objStyle.backgroundOrigin = "border-box";
    }
    objStyle.boxShadow = "";
    if (objDesign.blnShadow) {
        const arrParts = getColorParts(objDesign.strShadowColor);
        const strColor = "rgba(" + [...arrParts, objDesign.dblShadowOpacity].join(", ") + ")";
        objStyle.boxShadow = "0 " + objDesign.dblShadowDistance + "px " + objDesign.dblShadowBlur + "px " + strColor;
    }
    if (strShownState === "Normal") {
        return;
    }

    // template triggers win against values on the control
    const objColors = objDesign.objColors[strShownState];
    const blnTemplate = objDesign.strType !== "Border";
    if (objColors.strBackground && (blnTemplate || !objLocal.Background)) {
        objStyle.backgroundImage = "none";
        objStyle.backgroundColor = toCssColor(objColors.strBackground);
    }
    if (objColors.strBorder && (blnTemplate || !objLocal.BorderBrush)) {
        objStyle.borderColor = toCssColor(objColors.strBorder);
    }
    if (objColors.strText && !objLocal.Foreground) {
        objStyle.color = toCssColor(objColors.strText);
    }
}

function applyDesign(divControl, objControl, objActual) {
    const objDesign = getDesignOf(objControl);
    if (!objDesign) {
        return;
    }
    let strShownState = "Normal";
    if (objActual.IsEnabled === "False" && objDesign.objColors.Disabled) {
        // own disabled colors -> no fading
        strShownState = "Disabled";
        divControl.style.opacity = objActual.Opacity;
    }
    if (blnDesignOpen && objControl === getSelected() && strState !== "Normal") {
        strShownState = strState;
    }
    drawDesign(divControl, objDesign, strShownState, objControl.objValues);
}

function assignDesign(objControl, objDesign) {
    if (!objDesign) {
        delete objControl.objExtra.Style;
        return;
    }
    objControl.objExtra.Style = toStyleReference(objDesign.strName);
    removeHidingValues(objControl, objDesign);
}

function getHidingValues(objControl, objDesign) {
    const arrNames = [];
    for (const strName in getDesignValues(objDesign)) {
        if (strName in objControl.objValues) {
            arrNames.push(strName);
        }
    }
    return arrNames;
}

function removeHidingValues(objControl, objDesign) {
    for (const strName of getHidingValues(objControl, objDesign)) {
        delete objControl.objValues[strName];
    }
}

function getControlsWithDesign(objDesign) {
    return arrControls.filter(function (objControl) {
        return getDesignOf(objControl) === objDesign;
    });
}

function getFreeDesignName(strType) {
    let intNumber = 1;
    while (checkDesignName(strType + "Design" + intNumber, null) !== "") {
        intNumber++;
    }
    return strType + "Design" + intNumber;
}

function checkDesignName(strName, objDesign) {
    if (!strName) {
        return "Enter a name.";
    }
    const strError = checkName(strName, null, []);
    if (strError) {
        return strError;
    }
    const objSameName = findDesign(strName, objWindow);
    if (objSameName && objSameName !== objDesign) {
        return "This name is already in use.";
    }
    for (const objRaw of objWindow.arrRaw) {
        if (objRaw.strXml.includes('x:Key="' + strName + '"')) {
            return "This name is already in use.";
        }
    }
    return "";
}

// used in XML too, e.g. BasedOn
function getAllRawBlocks() {
    const arrBlocks = [...objWindow.arrRaw];
    for (const objControl of arrControls) {
        arrBlocks.push(...objControl.arrRaw);
    }
    return arrBlocks;
}

function renameDesign(objDesign, strNewName) {
    const strOldReference = toStyleReference(objDesign.strName);
    const strNewReference = toStyleReference(strNewName);
    for (const objControl of getControlsWithDesign(objDesign)) {
        objControl.objExtra.Style = strNewReference;
    }
    for (const objRaw of getAllRawBlocks()) {
        objRaw.strXml = objRaw.strXml.replaceAll(strOldReference, strNewReference);
        objRaw.strWithDesigns = objRaw.strWithDesigns.replaceAll(strOldReference, strNewReference);
    }
    objDesign.strName = strNewName;
}

function deleteDesign(objDesign) {
    for (const objRaw of getAllRawBlocks()) {
        if (objRaw.strXml.includes(toStyleReference(objDesign.strName))) {
            showMessage("This design is still used by markup in the XAML code.");
            return;
        }
    }
    saveState();
    for (const objControl of getControlsWithDesign(objDesign)) {
        delete objControl.objExtra.Style;
    }
    objWindow.arrDesigns.splice(objWindow.arrDesigns.indexOf(objDesign), 1);
    strState = "Normal";
    updateAll();
}

function switchPage(blnDesign) {
    blnDesignOpen = blnDesign;
    strState = "Normal";
    getElement("btnPageProperties").setAttribute("aria-pressed", !blnDesign);
    getElement("btnPageDesign").setAttribute("aria-pressed", blnDesign);
    getElement("secProperties").classList.toggle("design", blnDesign);
    showPreview();
    showProperties();
}

function showDesign() {
    const divDesign = getElement("divDesign");
    const intScroll = divDesign.scrollTop;
    const objControl = getSelected();
    divDesign.replaceChildren();
    if (!Object.hasOwn(objStates, objControl.strType)) {
        divDesign.append(buildHint("Select a Button, TextBox or Border to design it."));
        return;
    }
    if (objControl.arrCodeOnly.includes("Style")) {
        divDesign.append(buildHint("This element has its own style. Edit it in the XAML code."));
        return;
    }

    const objDesign = getDesignOf(objControl);
    divDesign.append(buildDesignList(objControl, objDesign));
    divDesign.append(buildButton("+ New design", function () {
        saveState();
        const objNewDesign = createDesignFrom(getFreeDesignName(objControl.strType), objControl);
        objWindow.arrDesigns.push(objNewDesign);
        assignDesign(objControl, objNewDesign);
        strState = "Normal";
        updateAll();
    }));
    if (!objDesign) {
        divDesign.append(buildHint("A design adds round corners, gradients, shadows and hover colors. "
            + "Several elements can share it."));
        return;
    }
    buildDesignFields(divDesign, objControl, objDesign);
    divDesign.scrollTop = intScroll;
}

function buildDesignFields(divDesign, objControl, objDesign) {
    divDesign.append(buildNameField(objDesign));
    const arrHiding = getHidingValues(objControl, objDesign);
    if (arrHiding.length > 0) {
        divDesign.append(buildHint("Set on this element and stronger than the design: " + arrHiding.join(", ") + "."));
        divDesign.append(buildButton("Use design values", function () {
            saveState();
            removeHidingValues(objControl, objDesign);
            updateAll();
        }));
    }
    divDesign.append(buildSample(objControl, objDesign), buildStateButtons(objDesign));

    const objColors = objDesign.objColors[strState];
    const blnNormal = strState === "Normal";
    divDesign.append(buildHeading("Colors · " + objTriggers[strState].strTitle));
    divDesign.append(buildColorField("Background", objColors, "strBackground", !blnNormal));
    if (blnNormal) {
        divDesign.append(buildSwitch("Gradient", objDesign, "blnGradient"));
        if (objDesign.blnGradient) {
            divDesign.append(buildColorField("Second color", objDesign, "strSecondColor", false));
            divDesign.append(buildDirectionList(objDesign));
        }
    }
    divDesign.append(buildColorField("Border", objColors, "strBorder", !blnNormal));
    if (objDesign.strType !== "Border") {
        divDesign.append(buildColorField("Text", objColors, "strText", !blnNormal));
    }
    if (blnNormal && objDesign.strType === "Button") {
        divDesign.append(buildButton("Match other states to these colors", function () {
            saveState();
            matchStates(objDesign);
            updateAll();
        }));
    }

    divDesign.append(buildHeading("Shape"));
    divDesign.append(buildSlider("Corner radius", objDesign, "dblCornerRadius", 50, 1));
    divDesign.append(buildSlider("Border width", objDesign, "dblBorderWidth", 10, 1));
    divDesign.append(buildSlider("Padding left/right", objDesign, "dblPaddingX", 40, 1));
    divDesign.append(buildSlider("Padding top/bottom", objDesign, "dblPaddingY", 40, 1));

    divDesign.append(buildHeading("Shadow"));
    divDesign.append(buildSwitch("Drop shadow", objDesign, "blnShadow"));
    if (objDesign.blnShadow) {
        divDesign.append(buildColorField("Shadow color", objDesign, "strShadowColor", false));
        divDesign.append(buildSlider("Blur", objDesign, "dblShadowBlur", 50, 1));
        divDesign.append(buildSlider("Distance", objDesign, "dblShadowDistance", 30, 1));
        divDesign.append(buildSlider("Opacity", objDesign, "dblShadowOpacity", 1, 0.05));
    }
    divDesign.append(buildButton("Delete design", function () {
        deleteDesign(objDesign);
    }));
}

// no rebuild -> slider does not jump
function showDesignChange() {
    showPreview();
    showXaml();
    showSample(strState);
}

function showSample(strShownState) {
    const divSample = getElement("divSample");
    const objDesign = getDesignOf(getSelected());
    if (!divSample || !objDesign) {
        return;
    }
    const objNormal = objDesign.objColors.Normal;
    divSample.style.backgroundImage = "none";
    divSample.style.backgroundColor = toCssColor(objNormal.strBackground);
    divSample.style.borderColor = toCssColor(objNormal.strBorder);
    divSample.style.color = toCssColor(objNormal.strText);
    divSample.style.borderWidth = objDesign.dblBorderWidth + "px";
    divSample.style.padding = objDesign.dblPaddingY + "px " + objDesign.dblPaddingX + "px";
    drawDesign(divSample, objDesign, strShownState, {});
}

function buildSample(objControl, objDesign) {
    const divSampleArea = document.createElement("div");
    divSampleArea.id = "divSampleArea";
    const divSample = document.createElement("div");
    divSample.id = "divSample";
    divSample.className = "sample" + objDesign.strType;
    divSample.textContent = "Try me";
    if (objDesign.strType === "Button") {
        divSample.textContent = removeAccessKey(objControl.objValues.Content) || "Button";
    }
    divSampleArea.append(divSample);

    divSample.onpointerenter = function () {
        showSample("Hover");
    };
    divSample.onpointerleave = function () {
        showSample(strState);
    };
    if (objDesign.strType === "Button") {
        divSample.onpointerdown = function () {
            showSample("Pressed");
        };
        divSample.onpointerup = function () {
            showSample("Hover");
        };
    }
    if (objDesign.strType === "TextBox") {
        divSample.onpointerdown = function () {
            showSample("Focused");
        };
    }
    // wait until the sample is on the page
    queueMicrotask(function () {
        showSample(strState);
    });
    return divSampleArea;
}

function buildStateButtons(objDesign) {
    const divStates = document.createElement("div");
    divStates.id = "divStates";
    for (const strEntry of objStates[objDesign.strType]) {
        const btnState = document.createElement("button");
        btnState.textContent = objTriggers[strEntry].strTitle;
        btnState.dataset.state = strEntry;
        btnState.setAttribute("aria-pressed", strEntry === strState);
        btnState.onclick = function () {
            strState = strEntry;
            showPreview();
            showDesign();
        };
        divStates.append(btnState);
    }
    return divStates;
}

function buildDesignList(objControl, objDesign) {
    // hyphen -> never a design name
    const strForeignStyle = "from-xaml";
    const cboDesign = document.createElement("select");
    cboDesign.add(new Option("(none)", ""));
    for (const objOther of objWindow.arrDesigns) {
        if (objOther.strType === objControl.strType) {
            cboDesign.add(new Option(objOther.strName, objOther.strName));
        }
    }
    cboDesign.value = "";
    if (objDesign) {
        cboDesign.value = objDesign.strName;
    } else if (objControl.objExtra.Style) {
        cboDesign.add(new Option("Style from XAML", strForeignStyle));
        cboDesign.value = strForeignStyle;
    }
    cboDesign.onchange = function () {
        if (cboDesign.value === strForeignStyle) {
            return;
        }
        saveState();
        assignDesign(objControl, findDesign(cboDesign.value, objWindow));
        strState = "Normal";
        updateAll();
    };

    const divRow = buildRow("Design", cboDesign);
    if (objDesign) {
        divRow.title = "Used by " + getControlsWithDesign(objDesign).length + " element(s)";
    }
    return divRow;
}

function buildHint(strText) {
    const pHint = document.createElement("p");
    pHint.className = "designHint";
    pHint.textContent = strText;
    return pHint;
}

function buildHeading(strText) {
    const divHeading = document.createElement("div");
    divHeading.className = "heading";
    divHeading.textContent = strText;
    return divHeading;
}

function buildButton(strText, funAction) {
    const btnAction = document.createElement("button");
    btnAction.className = "designButton";
    btnAction.textContent = strText;
    btnAction.onclick = funAction;
    return btnAction;
}

function buildRow(strTitle, elInput) {
    const divRow = document.createElement("div");
    divRow.className = "field";
    const lblTitle = document.createElement("label");
    lblTitle.textContent = strTitle;
    const divValue = document.createElement("div");
    divValue.className = "value";
    elInput.id = "design-" + strTitle;
    lblTitle.htmlFor = elInput.id;
    divValue.append(elInput);
    divRow.append(lblTitle, divValue);
    return divRow;
}

function connectDesignInput(txtInput, divRow, funCheck, funStore) {
    let blnSaved = false;
    let strValid = txtInput.value;
    txtInput.oninput = function () {
        const strValue = txtInput.value.trim();
        const strError = funCheck(strValue);
        divRow.classList.toggle("error", strError !== "");
        txtInput.setAttribute("aria-invalid", strError !== "");
        if (strError) {
            showMessage(strError);
            return;
        }
        if (!blnSaved) {
            saveState();
        }
        blnSaved = true;
        strValid = strValue;
        funStore(strValue);
        showDesignChange();
        showHint();
    };
    txtInput.onchange = function () {
        blnSaved = false;
    };
    txtInput.onblur = function () {
        blnSaved = false;
        if (divRow.classList.contains("error")) {
            txtInput.value = strValid;
            divRow.classList.remove("error");
            txtInput.setAttribute("aria-invalid", "false");
        }
    };
    txtInput.onkeydown = function (evtKey) {
        if (evtKey.key === "Enter") {
            txtInput.blur();
        }
    };
}

function buildNameField(objDesign) {
    const txtName = document.createElement("input");
    txtName.value = objDesign.strName;
    txtName.autocomplete = "off";
    const divRow = buildRow("Name", txtName);
    connectDesignInput(
        txtName,
        divRow,
        function (strValue) {
            return checkDesignName(strValue, objDesign);
        },
        function (strValue) {
            renameDesign(objDesign, strValue);
            const cboDesign = getElement("design-Design");
            const optCurrent = cboDesign.options[cboDesign.selectedIndex];
            optCurrent.textContent = strValue;
            optCurrent.value = strValue;
        }
    );
    return divRow;
}

function buildColorField(strTitle, objTarget, strField, blnEmptyAllowed) {
    const txtValue = document.createElement("input");
    txtValue.value = objTarget[strField];
    txtValue.autocomplete = "off";
    if (blnEmptyAllowed) {
        txtValue.placeholder = "Same as Normal";
    }
    const divRow = buildRow(strTitle, txtValue);
    const txtColor = buildColorPicker(strTitle, txtValue);
    txtColor.oninput = function () {
        txtValue.value = txtColor.value.toUpperCase();
        txtValue.oninput();
    };
    txtValue.before(txtColor);
    connectDesignInput(
        txtValue,
        divRow,
        function (strValue) {
            if (blnEmptyAllowed && strValue === "") {
                return "";
            }
            return checkColor(strValue);
        },
        function (strValue) {
            objTarget[strField] = strValue;
            showColor(txtColor, strValue);
        }
    );
    return divRow;
}

function buildSlider(strTitle, objDesign, strField, dblMaximum, dblStep) {
    const txtNumber = document.createElement("input");
    txtNumber.value = objDesign[strField];
    txtNumber.className = "number";
    txtNumber.autocomplete = "off";
    const divRow = buildRow(strTitle, txtNumber);
    const txtSlider = document.createElement("input");
    txtSlider.type = "range";
    txtSlider.min = 0;
    txtSlider.max = dblMaximum;
    txtSlider.step = dblStep;
    txtSlider.value = objDesign[strField];
    txtSlider.setAttribute("aria-label", strTitle);
    txtSlider.oninput = function () {
        txtNumber.value = txtSlider.value;
        txtNumber.oninput();
    };
    txtSlider.onchange = function () {
        txtNumber.onchange();
    };
    txtNumber.before(txtSlider);
    connectDesignInput(
        txtNumber,
        divRow,
        function (strValue) {
            if (!/^(\d+\.?\d*|\.\d+)$/.test(strValue)) {
                return "Enter zero or a positive number.";
            }
            if (Number(strValue) > dblMaximum) {
                return "The maximum is " + dblMaximum + ".";
            }
            return "";
        },
        function (strValue) {
            objDesign[strField] = Number(strValue);
            txtSlider.value = strValue;
        }
    );
    return divRow;
}

function buildSwitch(strTitle, objDesign, strField) {
    const chkSwitch = document.createElement("input");
    chkSwitch.type = "checkbox";
    chkSwitch.checked = objDesign[strField];
    chkSwitch.onchange = function () {
        saveState();
        objDesign[strField] = chkSwitch.checked;
        if (strField === "blnGradient" && chkSwitch.checked) {
            objDesign.strSecondColor = mixColors(objDesign.objColors.Normal.strBackground, "Black", 0.3);
        }
        updateAll();
    };
    return buildRow(strTitle, chkSwitch);
}

function buildDirectionList(objDesign) {
    const cboDirection = document.createElement("select");
    for (const strDirection in objGradients) {
        cboDirection.add(new Option(strDirection, strDirection));
    }
    cboDirection.value = objDesign.strDirection;
    cboDirection.onchange = function () {
        saveState();
        objDesign.strDirection = cboDirection.value;
        showDesignChange();
    };
    return buildRow("Direction", cboDirection);
}
