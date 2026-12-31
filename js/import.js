function parseXml(strText) {
    // keep line breaks -> correct line numbers in errors
    const strCode = strText.replace(/^\s*<\?xml\s[^?]*\?>/i, function (strFound) {
        return strFound.replace(/\S/g, "");
    });
    if (!strCode.trim()) {
        throw new Error("Paste a Window, a layout or a WPF control first.");
    }
    if (/<!DOCTYPE|<!ENTITY/i.test(strCode)) {
        throw new Error("Remove the XML document type or entity declarations.");
    }

    // frame -> snippets without xmlns can be read too
    const strStart = '<Import xmlns="' + strWpfNamespace + '" xmlns:x="' + strXamlNamespace
        + '" xmlns:wfi="' + strFormsNamespace + '">';
    const strXml = strStart + "\n" + strCode + "\n</Import>";
    const objDocument = new DOMParser().parseFromString(strXml, "application/xml");

    const elError = objDocument.querySelector("parsererror");
    if (elError) {
        const elText = elError.querySelector("div") || elError;
        // -1 because of the frame
        const strHint = elText.textContent.replace(/line (?:number )?(\d+)/i, function (strFound, strLine) {
            return "line " + Math.max(1, Number(strLine) - 1);
        });
        throw new Error("Invalid XML. " + strHint.trim().slice(0, 240));
    }

    const elFrame = objDocument.documentElement;
    if (elFrame.children.length === 0 || getDirectText(elFrame)) {
        throw new Error("Expected WPF elements enclosed in < and >.");
    }
    removeRepeatedNamespaces(elFrame);
    return elFrame;
}

// WPF: no attributes on <Grid.Resources> etc., not even xmlns
function removeRepeatedNamespaces(elFrame) {
    for (const elPart of elFrame.getElementsByTagName("*")) {
        if (!elPart.localName.includes(".")) {
            continue;
        }
        for (const objAttribute of Array.from(elPart.attributes)) {
            let strPrefix = null;
            if (objAttribute.name.startsWith("xmlns:")) {
                strPrefix = objAttribute.localName;
            } else if (objAttribute.name !== "xmlns") {
                continue;
            }
            if (elPart.parentElement.lookupNamespaceURI(strPrefix) === objAttribute.value) {
                elPart.removeAttribute(objAttribute.name);
            }
        }
    }
}

function isText(elNode) {
    return elNode.nodeType === Node.TEXT_NODE || elNode.nodeType === Node.CDATA_SECTION_NODE;
}

// line break = one space, like in XAML
function getDirectText(elPart) {
    let strText = "";
    for (const elNode of elPart.childNodes) {
        if (isText(elNode)) {
            strText += elNode.textContent;
        }
    }
    if (elPart.getAttribute("xml:space") === "preserve") {
        return strText;
    }
    return strText.replace(/\s+/g, " ").trim();
}

function getComments(elPart) {
    return Array.from(elPart.childNodes).filter(function (elNode) {
        return elNode.nodeType === Node.COMMENT_NODE;
    });
}

function isKnownControl(elPart) {
    if (elPart.localName === "WindowsFormsHost" && elPart.namespaceURI === strFormsNamespace) {
        return true;
    }
    return elPart.namespaceURI === strWpfNamespace && arrToolbox.includes(elPart.localName);
}

function isKnownNamespace(strNamespace) {
    return [strWpfNamespace, strXamlNamespace, strFormsNamespace].includes(strNamespace);
}

function readAllAttributes(elPart) {
    const objAttributes = {};
    for (const objAttribute of elPart.attributes) {
        objAttributes[objAttribute.name] = objAttribute.value;
    }
    return objAttributes;
}

// frame -> no repeated xmlns in the text (WPF error)
function toXmlText(elNode) {
    const strXmlnsNamespace = "http://www.w3.org/2000/xmlns/";
    const elFrame = elNode.ownerDocument.createElementNS(strWpfNamespace, "Frame");
    elFrame.setAttributeNS(strXmlnsNamespace, "xmlns:x", strXamlNamespace);

    // stop at the frame from parseXml()
    let elParent = elNode.parentElement;
    while (elParent && elParent.parentElement) {
        for (const objAttribute of elParent.attributes) {
            const blnPrefix = objAttribute.name.startsWith("xmlns:") && !isKnownNamespace(objAttribute.value);
            if (blnPrefix && !elFrame.hasAttribute(objAttribute.name)) {
                elFrame.setAttributeNS(strXmlnsNamespace, objAttribute.name, objAttribute.value);
            }
        }
        elParent = elParent.parentElement;
    }

    elFrame.append(elNode.cloneNode(true));
    const strXml = new XMLSerializer().serializeToString(elFrame);
    return strXml.slice(strXml.indexOf(">") + 1, strXml.lastIndexOf("</Frame>"));
}

function newRawBlock(strXml, intPosition, blnProperty) {
    return {
        strXml: strXml,
        intPosition: intPosition,    // children before this block
        blnProperty: blnProperty,    // e.g. <Grid.Resources>
        objCustom: null,
        strWithDesigns: ""           // resources with strDesignMarker
    };
}

function isValidClass(strClass) {
    return /^[\p{L}_][\p{L}\d_]*(\.[\p{L}_][\p{L}\d_]*)*$/u.test(strClass);
}

function readStyles(elResources) {
    const objStyles = {};
    for (const elStyle of getResourceList(elResources).children) {
        if (elStyle.localName !== "Style" || elStyle.namespaceURI !== strWpfNamespace) {
            continue;
        }

        // no x:Key -> style for the whole type
        const strKey = elStyle.getAttributeNS(strXamlNamespace, "Key");
        let strName = "Type " + getTypeName(elStyle.getAttribute("TargetType"));
        if (strKey) {
            strName = "Key " + strKey;
        }

        const strBase = getStyleName(elStyle.getAttribute("BasedOn"));
        const objValues = { ...objStyles[strBase] };
        for (const elSetter of elStyle.children) {
            if (elSetter.localName !== "Setter") {
                continue;
            }
            const strProperty = elSetter.getAttribute("Property");
            const strValue = elSetter.getAttribute("Value");
            if (strProperty && strValue && !strValue.startsWith("{")) {
                objValues[strProperty] = strValue;
            }
        }
        objStyles[strName] = objValues;
    }
    return objStyles;
}

function getResourceList(elResources) {
    const elFirst = elResources.firstElementChild;
    if (elFirst && elFirst.localName === "ResourceDictionary" && !elFirst.hasAttributeNS(strXamlNamespace, "Key")) {
        return elFirst;
    }
    return elResources;
}

function readResources(elResources, objNewWindow) {
    objNewWindow.objStyles = readStyles(elResources);
    const elList = getResourceList(elResources);
    for (const elStyle of Array.from(elList.children)) {
        const objDesign = readDesign(elStyle);
        if (!objDesign || findDesign(objDesign.strName, objNewWindow)) {
            continue;
        }
        objNewWindow.arrDesigns.push(objDesign);
        // remove the line break too -> no empty lines
        if (elStyle.previousSibling && isText(elStyle.previousSibling)) {
            elStyle.previousSibling.remove();
        }
        elStyle.remove();
    }
    if (elResources.children.length === 0 && getComments(elResources).length === 0) {
        return;
    }

    const objBlock = newRawBlock(toXmlText(elResources), 0, true);
    markDesignPosition(elList);
    objBlock.strWithDesigns = toXmlText(elResources);
    objNewWindow.arrRaw.push(objBlock);
    objNewWindow.arrCodeOnly.push("Resources");
}

// designs first -> other styles can use them
function markDesignPosition(elList) {
    const objDocument = elList.ownerDocument;
    const elMarker = objDocument.createComment(strDesignMarker.slice(4, -3));
    let elMerged = null;
    for (const elChild of elList.children) {
        if (elChild.localName.endsWith(".MergedDictionaries")) {
            elMerged = elChild;
        }
    }

    if (elMerged) {
        elMerged.after(elMarker);
    } else if (elList.hasAttribute("Source")) {
        // Source -> no own entries allowed
        const elNewList = objDocument.createElementNS(strWpfNamespace, "ResourceDictionary");
        const elNewMerged = objDocument.createElementNS(strWpfNamespace, "ResourceDictionary.MergedDictionaries");
        elList.replaceWith(elNewList);
        elNewMerged.append(elList);
        elNewList.append(elNewMerged, elMarker);
    } else {
        elList.prepend(elMarker);
    }
}

function getTypeName(strType) {
    return (strType || "").replace("{x:Type", "").replace("}", "").trim();
}

// "{StaticResource Round}" -> "Key Round"
// "{StaticResource {x:Type Button}}" -> "Type Button"
function getStyleName(strStyle) {
    const strReference = (strStyle || "").trim();
    if (!strReference.startsWith("{StaticResource ")) {
        return "";
    }
    const strName = strReference.slice("{StaticResource ".length, -1).trim();
    if (strName.startsWith("{x:Type")) {
        return "Type " + getTypeName(strName);
    }
    return "Key " + strName;
}

function readWindow(elWindow) {
    const strType = elWindow.localName;
    const objValues = readAllAttributes(elWindow);
    if (!objValues["xmlns"]) {
        objValues["xmlns"] = strWpfNamespace;
    }
    if (!objValues["xmlns:x"]) {
        objValues["xmlns:x"] = strXamlNamespace;
    }
    checkWindow(objValues);

    const objNewWindow = {
        intId: intWindowId,
        intParent: null,
        strType: strType,
        objValues: objValues,
        objExtra: {},
        objStyles: {},
        arrRaw: [],
        arrCodeOnly: [],
        arrPrologue: [],
        arrDesigns: []
    };
    const arrContent = [];
    for (const elChild of elWindow.childNodes) {
        if (elChild.nodeType === Node.COMMENT_NODE) {
            objNewWindow.arrRaw.push(newRawBlock(toXmlText(elChild), 0, false));
        }
        if (elChild.nodeType !== Node.ELEMENT_NODE) {
            continue;
        }

        if (elChild.localName === strType + ".Content") {
            arrContent.push(...elChild.children);
        } else if (elChild.localName === strType + ".Resources") {
            readResources(elChild, objNewWindow);
        } else if (elChild.localName.includes(".")) {
            objNewWindow.arrRaw.push(newRawBlock(toXmlText(elChild), 0, true));
            objNewWindow.arrCodeOnly.push(elChild.localName.split(".").pop());
        } else {
            arrContent.push(elChild);
        }
    }
    if (arrContent.length > 1 || getDirectText(elWindow) || elWindow.hasAttribute("Content")) {
        throw new Error("Use one layout inside the window. Place multiple controls inside a Grid.");
    }
    return { objNewWindow: objNewWindow, arrContent: arrContent };
}

function checkWindow(objValues) {
    if (objValues["xmlns:x"] !== strXamlNamespace) {
        throw new Error("The x prefix must refer to the WPF XAML namespace.");
    }
    if (objValues["x:Class"] && !isValidClass(objValues["x:Class"])) {
        throw new Error("Check x:Class, for example MyProject.MainWindow.");
    }
    for (const strName of ["Width", "Height"]) {
        const strSize = objValues[strName] || "Auto";
        const blnNumber = /^\d*\.?\d+(px|cm|in|pt)?$/i.test(strSize);
        if (strSize.toLowerCase() !== "auto" && !strSize.startsWith("{") && !blnNumber) {
            throw new Error("Invalid window " + strName + ". Use a size such as 800 or Auto.");
        }
    }
}

// too complex for the input field -> ""
function readGridSizes(elGroup, objControl) {
    let strTag = "RowDefinition";
    let strSizeName = "Height";
    if (elGroup.localName === "Grid.ColumnDefinitions") {
        strTag = "ColumnDefinition";
        strSizeName = "Width";
    }

    const arrSizes = [];
    const arrMinimum = [];
    let blnKeepXml = getComments(elGroup).length > 0;
    for (const elDefinition of elGroup.children) {
        if (elDefinition.localName !== strTag || elDefinition.children.length > 0) {
            return "";
        }
        for (const objAttribute of elDefinition.attributes) {
            if (objAttribute.name !== strSizeName) {
                blnKeepXml = true;
            }
        }
        let strSize = elDefinition.getAttribute(strSizeName) || "*";
        if (strSize.toLowerCase() === "auto") {
            strSize = "Auto";
        }
        if (!isGridLength(strSize)) {
            return "";
        }
        arrSizes.push(strSize);
        arrMinimum.push(Number(elDefinition.getAttribute("Min" + strSizeName)) || 0);
    }
    if (blnKeepXml) {
        objControl.objGridSizes[strTag + "s"] = { arrSizes: arrSizes, arrMinimum: arrMinimum };
        return "";
    }
    return arrSizes.join(", ");
}

function readItems(elControl) {
    const strType = elControl.localName;
    const strField = getItemField(strType);
    const arrTexts = [];
    for (const elItem of elControl.children) {
        if (elItem.localName.includes(".")) {
            continue;
        }
        const blnNested = elItem.children.length > 0 || getComments(elItem).length > 0;
        if (elItem.localName !== objItemTypes[strType] || blnNested) {
            return "";
        }
        for (const objAttribute of elItem.attributes) {
            if (objAttribute.name !== strField) {
                return "";
            }
        }
        let strText = elItem.getAttribute(strField) || getDirectText(elItem);
        if (!strText || strText.includes("|") || strText.trim() !== strText) {
            return "";
        }
        if (strText.startsWith("{}")) {
            strText = strText.slice(2);
        } else if (strText.startsWith("{")) {
            return "";
        }
        arrTexts.push(strText);
    }
    return arrTexts.join(" | ");
}

function readAttributes(elControl, objControl, objParent, arrNewControls) {
    const objFields = getDefaults(objControl, objParent);
    for (const objAttribute of elControl.attributes) {
        let strName = objAttribute.name;
        if (strName.startsWith("xmlns") && isKnownNamespace(objAttribute.value)) {
            continue;
        }
        if (objAttribute.namespaceURI === strXamlNamespace && objAttribute.localName === "Name") {
            strName = "Name";
        }
        if (strName === "Name" && objControl.objValues.Name) {
            throw new Error("Use either Name or x:Name on a control.");
        }

        const strDataType = getDataType(strName, objControl);
        if (!Object.hasOwn(objFields, strName) || isMarkupOnly(objAttribute.value, strDataType)) {
            objControl.objExtra[strName] = objAttribute.value;
            continue;
        }
        const strField = objControl.strType + "." + strName;
        const strValue = normalizeValue(objAttribute.value, strDataType, strField);
        const strError = checkValue(strName, strValue, strDataType, objControl, arrNewControls);
        if (strError) {
            throw new Error(strField + " · " + strError);
        }
        objControl.objValues[strName] = strValue;
    }
}

// valid XAML, but not for the input fields
function isMarkupOnly(strValue, strDataType) {
    if (strValue === "{x:Null}") {
        return strDataType !== "Boolean?";
    }
    if (strValue.startsWith("{") && !strValue.startsWith("{}")) {
        return true;
    }
    if (strDataType === "Double" || strDataType === "Thickness") {
        return /\d(px|pt|cm|in)\b/i.test(strValue);
    }
    if (strDataType === "Brush") {
        return strValue.startsWith("sc#");
    }
    // WPF accepts more than the lists, e.g. FontWeight="500"
    if (["FontWeight", "FontStretch", "Cursor", "TextDecorationCollection"].includes(strDataType)) {
        return findOption(objOptions[strDataType], strValue) === "";
    }
    return false;
}

// WPF ignores upper/lower case
function findOption(arrOptions, strValue) {
    for (const strOption of arrOptions) {
        if (strOption.toLowerCase() === strValue.toLowerCase()) {
            return strOption;
        }
    }
    return "";
}

function normalizeValue(strRawValue, strDataType, strField) {
    let strValue = strRawValue;
    if (strValue.startsWith("{}")) {
        strValue = strValue.slice(2);
    }
    if (strDataType === "Double" && ["nan", "auto"].includes(strValue.toLowerCase())) {
        return "Auto";
    }

    let arrOptions = objOptions[strDataType];
    if (strDataType === "Boolean") {
        arrOptions = ["True", "False"];
    }
    if (arrOptions) {
        const strOption = findOption(arrOptions, strValue);
        if (strOption === "") {
            throw new Error("Check " + strField + ". Expected " + arrOptions.join(", ") + ".");
        }
        return strOption;
    }
    if (["Thickness", "CornerRadius", "Point", "DoubleCollection"].includes(strDataType)) {
        return strValue.trim().split(/\s*,\s*|\s+/).join(",");
    }
    return strValue;
}

function readTemplate(elBlock, objTabControl, arrNewControls) {
    const elTemplate = elBlock.firstElementChild;
    if (elBlock.children.length !== 1 || elBlock.attributes.length > 0) {
        return false;
    }
    if (elTemplate.localName !== "DataTemplate" || elTemplate.namespaceURI !== strWpfNamespace) {
        return false;
    }
    if (elTemplate.children.length !== 1 || elTemplate.attributes.length > 0) {
        return false;
    }
    if (!isKnownControl(elTemplate.firstElementChild)) {
        return false;
    }
    for (const elComment of [...getComments(elBlock), ...getComments(elTemplate)]) {
        objTabControl.arrRaw.push(newRawBlock(toXmlText(elComment), 0, false));
    }
    readControl(elTemplate.firstElementChild, objTabControl, arrNewControls);
    objTabControl.blnTemplate = true;
    return true;
}

// false -> content stays XML, e.g. <Bold>
function readText(elControl, objControl) {
    const strType = objControl.strType;
    const strText = getDirectText(elControl);
    let blnTags = false;
    for (const elChild of elControl.children) {
        if (!elChild.localName.includes(".")) {
            blnTags = true;
        }
    }
    if (strType === "TextBlock" && blnTags) {
        const strXml = Array.from(elControl.childNodes, toXmlText).join("").trim();
        objControl.arrRaw.push(newRawBlock(strXml, 0, false));
        objControl.arrCodeOnly.push("Text");
        objControl.strFormattedText = getFormattedText(elControl).replace(/ *\n */g, "\n").trim();
        return false;
    }
    if (!strText) {
        return true;
    }

    let strField = "Content";
    if (strType === "TextBlock" || strType === "TextBox") {
        strField = "Text";
    }
    if (!Object.hasOwn(objDefaults[strType], strField) || elControl.hasAttribute(strField)) {
        throw new Error("Use a single " + strField + " attribute on " + strType + " instead of mixed text and markup.");
    }
    if (blnTags) {
        throw new Error(strType + " accepts either text or one element, not both.");
    }
    objControl.objValues[strField] = strText;
    return true;
}

function getFormattedText(elPart) {
    let strText = "";
    for (const elNode of elPart.childNodes) {
        if (isText(elNode)) {
            strText += elNode.textContent.replace(/\s+/g, " ");
        }
        if (elNode.nodeType !== Node.ELEMENT_NODE || elNode.localName.includes(".")) {
            continue;
        }
        const strRunText = elNode.getAttribute("Text") || "";
        if (elNode.localName === "LineBreak") {
            strText += "\n";
        } else if (!strRunText.startsWith("{")) {
            strText += strRunText;
        }
        strText += getFormattedText(elNode);
    }
    return strText;
}

function readControl(elControl, objParent, arrNewControls) {
    let intParent = intWindowId;
    if (objParent) {
        intParent = objParent.intId;
    }
    const objControl = newControl(arrNewControls.length, intParent, elControl.localName);
    const strItemTag = objItemTypes[objControl.strType];
    readAttributes(elControl, objControl, objParent, arrNewControls);
    arrNewControls.push(objControl);
    if (!readText(elControl, objControl)) {
        return;
    }

    if (strItemTag) {
        const strItems = readItems(elControl);
        if (strItems) {
            objControl.objValues.Items = strItems;
        } else {
            for (const elItem of elControl.children) {
                if (elItem.localName === strItemTag) {
                    const strText = elItem.getAttribute("Header") || elItem.getAttribute("Content");
                    objControl.arrTexts.push(strText || getDirectText(elItem));
                }
            }
        }
    }

    let intChildren = 0;
    for (const elChild of elControl.childNodes) {
        if (elChild.nodeType === Node.COMMENT_NODE) {
            objControl.arrRaw.push(newRawBlock(toXmlText(elChild), intChildren, false));
        }
        if (elChild.nodeType === Node.ELEMENT_NODE) {
            if (readChild(elChild, elControl, objControl, intChildren, arrNewControls)) {
                intChildren++;
            }
        }
    }
}

// true -> child is an editable control
function readChild(elChild, elControl, objControl, intChildren, arrNewControls) {
    const strType = objControl.strType;
    const strTag = elChild.localName;
    const blnSingle = arrSingleContainers.includes(strType);
    const blnContainer = blnSingle || arrContainers.includes(strType);

    if (strTag === objItemTypes[strType] && objControl.objValues.Items) {
        return false;
    }

    if (strType === "TabControl" && elChild.namespaceURI === strWpfNamespace) {
        if (strTag === "TabItem") {
            readControl(elChild, objControl, arrNewControls);
            return true;
        }
        const blnHasTabs = Array.from(elControl.children).some(function (elTab) {
            return elTab.localName === "TabItem";
        });
        if (strTag === "TabControl.ContentTemplate" && !blnHasTabs) {
            if (readTemplate(elChild, objControl, arrNewControls)) {
                return true;
            }
        }
    }

    if (strTag === "Grid.RowDefinitions" || strTag === "Grid.ColumnDefinitions") {
        const strSizes = readGridSizes(elChild, objControl);
        if (strSizes) {
            objControl.objValues[strTag.split(".")[1]] = strSizes;
            return false;
        }
    }

    if (isKnownControl(elChild) && blnContainer) {
        if (blnSingle && (intChildren > 0 || elControl.hasAttribute("Content"))) {
            throw new Error(strType + " accepts one child. Put the controls inside a Grid.");
        }
        if (strType === "ToolBarTray" && strTag !== "ToolBar") {
            throw new Error("A ToolBarTray accepts only ToolBar elements.");
        }
        readControl(elChild, objControl, arrNewControls);
        return true;
    }

    const blnProperty = strTag.includes(".");
    const objBlock = newRawBlock(toXmlText(elChild), intChildren, blnProperty);
    if (!blnProperty && blnContainer) {
        objBlock.objCustom = { strType: elChild.nodeName, objValues: readAllAttributes(elChild) };
    }
    objControl.arrRaw.push(objBlock);
    if (blnProperty) {
        objControl.arrCodeOnly.push(strTag.split(".").pop());
    } else if (objItemTypes[strType]) {
        objControl.arrCodeOnly.push("Items");
    } else {
        objControl.arrCodeOnly.push("Content");
    }
    return false;
}

function readDraft(strText) {
    const elFrame = parseXml(strText);
    let objNewWindow = structuredClone(objWindow);
    let arrContent = Array.from(elFrame.children);
    const elRoot = arrContent[0];
    if (["Window", "Page", "UserControl"].includes(elRoot.localName)) {
        if (arrContent.length !== 1 || elRoot.namespaceURI !== strWpfNamespace) {
            throw new Error("Use a single WPF window or layout.");
        }
        const objResult = readWindow(elRoot);
        objNewWindow = objResult.objNewWindow;
        arrContent = objResult.arrContent;
    }
    for (const elComment of getComments(elFrame)) {
        objNewWindow.arrPrologue.push(toXmlText(elComment));
    }
    for (const elPart of arrContent) {
        if (!isKnownControl(elPart)) {
            throw new Error("Unsupported root <" + elPart.nodeName + ">. Use a WPF Window, Grid or toolbox control.");
        }
    }

    const arrNewControls = [];
    const arrLayouts = ["Grid", "Canvas", "StackPanel", "DockPanel", "WrapPanel"];
    if (arrContent.length === 1 && arrLayouts.includes(arrContent[0].localName)) {
        readControl(arrContent[0], null, arrNewControls);
    } else {
        const objGrid = newControl(0, intWindowId, "Grid");
        arrNewControls.push(objGrid);
        for (const elPart of arrContent) {
            readControl(elPart, objGrid, arrNewControls);
        }
    }
    return { objNewWindow: objNewWindow, arrNewControls: arrNewControls };
}
