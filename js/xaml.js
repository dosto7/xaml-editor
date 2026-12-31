const strWpfNamespace = "http://schemas.microsoft.com/winfx/2006/xaml/presentation";
const strXamlNamespace = "http://schemas.microsoft.com/winfx/2006/xaml";
const strFormsNamespace = "clr-namespace:System.Windows.Forms.Integration;assembly=WindowsFormsIntegration";

const intWindowId = -1;
let objWindow = {
    intId: intWindowId,
    intParent: null,
    strType: "Window",
    objValues: {
        "x:Class": "WpfApp1.MainWindow",
        "xmlns": strWpfNamespace,
        "xmlns:x": strXamlNamespace,
        "Title": "MainWindow",
        "Height": "450",
        "Width": "800"
    },
    objExtra: {},
    objStyles: {},
    arrRaw: [],
    arrCodeOnly: [],
    arrPrologue: [],     // comments outside the window
    arrDesigns: []
};

// draft = changed text, not applied yet
let blnDraft = false;
let strLastCode = "";

function escapeXml(strText) {
    return strText
        .replaceAll("&", "&amp;")
        .replaceAll('"', "&quot;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll("\n", "&#10;")
        .replaceAll("\r", "&#13;")
        .replaceAll("\t", "&#9;");
}

function writeAttribute(strName, strValue) {
    let strXamlName = strName;
    let strXamlValue = strValue;
    // no "Auto" allowed here -> NaN
    const arrWithoutAuto = ["RowHeight", "RowHeaderWidth", "ColumnHeaderHeight", "BaselineOffset"];
    if (strValue === "Auto" && (arrWithoutAuto.includes(strName) || strName.startsWith("Canvas."))) {
        strXamlValue = "NaN";
    }
    // "{" at the start -> "{}{"
    if (strValue.startsWith("{") && objDataTypes[strName] !== "Boolean?") {
        strXamlValue = "{}" + strValue;
    }
    if (strName === "Name") {
        strXamlName = "x:Name";
    }
    return strXamlName + '="' + escapeXml(strXamlValue) + '"';
}

function splitItems(strItems) {
    if (!strItems) {
        return [];
    }
    return strItems.split("|").map(function (strItem) {
        return strItem.trim();
    });
}

function createXaml() {
    const objAttributes = { ...objWindow.objValues };
    for (const objControl of arrControls) {
        if (objControl.strType === "WindowsFormsHost") {
            objAttributes["xmlns:wfi"] = strFormsNamespace;
        }
    }

    let strFirstLine = "<" + objWindow.strType;
    const arrNamespaces = [];
    const arrPairs = [];
    for (const strName in objAttributes) {
        const strPair = strName + '="' + escapeXml(objAttributes[strName]) + '"';
        if (strName === "x:Class") {
            strFirstLine += " " + strPair;
        } else if (strName.startsWith("xmlns")) {
            arrNamespaces.push("        " + strPair);
        } else {
            arrPairs.push(strPair);
        }
    }

    const arrHead = [strFirstLine, ...arrNamespaces, ...wrapWindowAttributes(arrPairs)];
    arrHead[arrHead.length - 1] += ">";
    const arrLines = [...objWindow.arrPrologue, ...arrHead, ...writeWindowBlocks()];
    arrLines.push(writeControl(arrControls[0], "    "));
    arrLines.push("</" + objWindow.strType + ">");
    return arrLines.join("\n");
}

function wrapWindowAttributes(arrPairs) {
    const arrLines = [];
    let strLine = "";
    for (const strPair of arrPairs) {
        if (strLine === "") {
            strLine = strPair;
        } else if (strLine.length + strPair.length > 78) {
            arrLines.push("        " + strLine);
            strLine = strPair;
        } else {
            strLine += " " + strPair;
        }
    }
    if (strLine !== "") {
        arrLines.push("        " + strLine);
    }
    return arrLines;
}

const strDesignMarker = "<!--Designs are inserted here-->";

function writeWindowBlocks() {
    const arrLines = [];
    const arrStyles = [];
    for (const objDesign of objWindow.arrDesigns) {
        arrStyles.push(writeDesign(objDesign, "        "));
    }

    const arrBlocks = [];
    let blnResourcesExist = false;
    for (const objRaw of objWindow.arrRaw) {
        let strXml = objRaw.strXml;
        if (objRaw.strWithDesigns !== "") {
            blnResourcesExist = true;
            if (arrStyles.length > 0) {
                strXml = objRaw.strWithDesigns.split(strDesignMarker).join("\n" + arrStyles.join("\n"));
            }
        }
        arrBlocks.push("    " + strXml);
    }

    if (arrStyles.length > 0 && !blnResourcesExist) {
        const strTag = objWindow.strType + ".Resources";
        arrLines.push("    <" + strTag + ">", ...arrStyles, "    </" + strTag + ">");
    }
    arrLines.push(...arrBlocks);
    return arrLines;
}

function writeControl(objControl, strIndent) {
    let strTag = objControl.strType;
    if (strTag === "WindowsFormsHost") {
        strTag = "wfi:WindowsFormsHost";
    }

    const strStart = writeAttributes(objControl, strIndent, strTag);
    const arrContent = writeContent(objControl, strIndent + "    ");
    if (arrContent.length === 0) {
        return strStart + " />";
    }
    return [strStart + ">", ...arrContent, strIndent + "</" + strTag + ">"].join("\n");
}

function writeAttributes(objControl, strIndent, strTag) {
    const arrPairs = [];
    for (const strName in objControl.objExtra) {
        if (!(strName in objControl.objValues)) {
            arrPairs.push(strName + '="' + escapeXml(objControl.objExtra[strName]) + '"');
        }
    }
    for (const strName in objControl.objValues) {
        if (!["Items", "ColumnDefinitions", "RowDefinitions"].includes(strName)) {
            arrPairs.push(writeAttribute(strName, objControl.objValues[strName]));
        }
    }

    const arrLines = [];
    let strLine = strIndent + "<" + strTag;
    for (const strPair of arrPairs) {
        if (strLine.length + strPair.length > 78) {
            arrLines.push(strLine);
            strLine = strIndent + "    " + strPair;
        } else {
            strLine += " " + strPair;
        }
    }
    arrLines.push(strLine);
    return arrLines.join("\n");
}

// order in WPF: property blocks, then content
function writeContent(objControl, strIndent) {
    const arrLines = [];
    for (const objRaw of objControl.arrRaw) {
        if (objRaw.blnProperty) {
            arrLines.push(strIndent + objRaw.strXml);
        }
    }
    arrLines.push(...writeGridSizes(objControl, "Column", "Width", strIndent));
    arrLines.push(...writeGridSizes(objControl, "Row", "Height", strIndent));

    const strItemTag = objItemTypes[objControl.strType];
    const strItemField = getItemField(objControl.strType);
    for (const strText of splitItems(objControl.objValues.Items)) {
        arrLines.push(strIndent + "<" + strItemTag + " " + writeAttribute(strItemField, strText) + " />");
    }

    for (const objPiece of orderContent(objControl)) {
        if (objPiece.strXml) {
            arrLines.push(strIndent + objPiece.strXml);
        } else if (objControl.blnTemplate) {
            arrLines.push(strIndent + "<TabControl.ContentTemplate>");
            arrLines.push(strIndent + "    <DataTemplate>");
            arrLines.push(writeControl(objPiece, strIndent + "        "));
            arrLines.push(strIndent + "    </DataTemplate>");
            arrLines.push(strIndent + "</TabControl.ContentTemplate>");
        } else {
            arrLines.push(writeControl(objPiece, strIndent));
        }
    }
    return arrLines;
}

function getItemField(strType) {
    if (strType === "TreeView" || strType === "Menu") {
        return "Header";
    }
    return "Content";
}

function writeGridSizes(objControl, strDirection, strSizeName, strIndent) {
    const strGroup = strDirection + "Definitions";
    const strSizes = objControl.objValues[strGroup];
    if (!strSizes) {
        return [];
    }
    const arrLines = [strIndent + "<Grid." + strGroup + ">"];
    for (const strSize of strSizes.split(",")) {
        const strPair = writeAttribute(strSizeName, strSize.trim());
        arrLines.push(strIndent + "    <" + strDirection + "Definition " + strPair + " />");
    }
    arrLines.push(strIndent + "</Grid." + strGroup + ">");
    return arrLines;
}

function orderContent(objControl) {
    const arrChildren = getChildren(objControl);
    const arrPieces = [];
    for (let intPosition = 0; intPosition <= arrChildren.length; intPosition++) {
        const blnEnd = intPosition === arrChildren.length;
        for (const objRaw of objControl.arrRaw) {
            const blnHere = objRaw.intPosition === intPosition || (blnEnd && objRaw.intPosition > intPosition);
            if (blnHere && !objRaw.blnProperty) {
                arrPieces.push(objRaw);
            }
        }
        if (!blnEnd) {
            arrPieces.push(arrChildren[intPosition]);
        }
    }
    return arrPieces;
}

// colored code behind the text field
function colorCode() {
    const arrLines = txtXaml.value.split("\n");
    const arrNumbers = [];
    preXaml.replaceChildren();
    for (let intLine = 0; intLine < arrLines.length; intLine++) {
        arrNumbers.push(intLine + 1);
        if (intLine > 0) {
            preXaml.append("\n");
        }
        // split at "texts" and <tags
        const arrPieces = arrLines[intLine].split(/("[^"]*"|'[^']*'|<\/?[\w:.-]+)/g);
        for (const strPiece of arrPieces) {
            if (strPiece.startsWith("<")) {
                preXaml.append(buildColoredText("b", strPiece));
            } else if (strPiece.startsWith('"') || strPiece.startsWith("'")) {
                preXaml.append(buildColoredText("span", strPiece));
            } else {
                preXaml.append(strPiece);
            }
        }
    }
    preLineNumbers.textContent = arrNumbers.join("\n");
    scrollCode();
}

function buildColoredText(strTag, strText) {
    const elColored = document.createElement(strTag);
    elColored.textContent = strText;
    return elColored;
}

function scrollCode() {
    preLineNumbers.scrollTop = txtXaml.scrollTop;
    preXaml.scrollTop = txtXaml.scrollTop;
    preXaml.scrollLeft = txtXaml.scrollLeft;
}

function showXaml() {
    if (blnDraft) {
        return;
    }
    const strCode = createXaml();
    if (strCode === strLastCode && txtXaml.value === strCode) {
        return;
    }
    strLastCode = strCode;
    const intTop = txtXaml.scrollTop;
    const intLeft = txtXaml.scrollLeft;
    txtXaml.value = strCode;
    txtXaml.scrollTop = intTop;
    txtXaml.scrollLeft = intLeft;
    colorCode();
}

function setDraft(blnNewDraft) {
    blnDraft = blnNewDraft;
    getElement("secCode").classList.toggle("draft", blnDraft);
    getElement("btnApply").disabled = !blnDraft;
    getElement("btnRevert").disabled = !blnDraft;
    getElement("btnOpen").disabled = blnDraft;
    getElement("pCodeError").hidden = true;
    txtXaml.setAttribute("aria-invalid", "false");
    for (const elArea of document.querySelectorAll("header, aside, nav, #divWindow")) {
        elArea.inert = blnDraft;
    }
    if (blnDraft) {
        getElement("spnStatus").textContent = "Editing";
        showMessage("Apply XAML to update the preview, or revert to the last design.");
    } else {
        getElement("spnStatus").textContent = "Live";
        showHint();
    }
}

function showCodeError(strText) {
    getElement("pCodeError").textContent = strText;
    getElement("pCodeError").hidden = false;
    txtXaml.setAttribute("aria-invalid", "true");
    txtXaml.focus();
}

function applyXaml() {
    if (!blnDraft) {
        return;
    }
    let objResult = null;
    try {
        objResult = readDraft(txtXaml.value);
    } catch (objError) {
        showCodeError(objError.message);
        return;
    }
    saveState();
    objWindow = objResult.objNewWindow;
    arrControls = objResult.arrNewControls;
    intNextId = arrControls.length;
    intSelected = 0;
    objOpenTabs = {};
    setDraft(false);
    txtPropertySearch.value = "";
    divFields.scrollTop = 0;
    if (arrControls.length > 1) {
        selectControl(1);
    } else {
        selectControl(0);
    }
    fitWindow();
    showMessage(getImportMessage());
}

function getImportMessage() {
    let blnCodeOnly = objWindow.arrRaw.length > 0;
    let blnCustom = false;
    for (const objControl of arrControls) {
        if (objControl.arrRaw.length > 0 || Object.keys(objControl.objExtra).length > 0) {
            blnCodeOnly = true;
        }
        for (const objRaw of objControl.arrRaw) {
            if (objRaw.objCustom && objRaw.objCustom.strType !== "Line") {
                blnCustom = true;
            }
        }
    }
    if (blnCustom) {
        return "Applied. Custom controls use placeholders. Bindings and C# are not executed.";
    }
    if (blnCodeOnly) {
        return "Applied. The preview shows the layout without live data or C#.";
    }
    return "XAML applied. Select a control to edit its properties.";
}

async function copyXaml() {
    try {
        await navigator.clipboard.writeText(txtXaml.value);
    } catch {
        getElement("secCode").classList.remove("small");
        txtXaml.focus();
        txtXaml.select();
        showMessage("XAML selected. Press Ctrl+C to copy.");
        return;
    }
    const strClass = objWindow.objValues["x:Class"];
    if (strClass) {
        showMessage("Copied the full file. Check that x:Class matches " + strClass + " in your project.");
    } else {
        showMessage("Copied. For a project with code-behind, set x:Class to match its class.");
    }
}

function connectEditor() {
    txtXaml.onscroll = scrollCode;
    txtXaml.oninput = function () {
        setDraft(txtXaml.value !== strLastCode);
        colorCode();
    };
    txtXaml.onkeydown = function (evtKey) {
        if ((evtKey.ctrlKey || evtKey.metaKey) && evtKey.key === "Enter") {
            evtKey.preventDefault();
            applyXaml();
        }
    };
    getElement("btnApply").onclick = applyXaml;
    getElement("btnRevert").onclick = function () {
        setDraft(false);
        showXaml();
    };

    const btnExpand = getElement("btnExpand");
    btnExpand.onclick = function () {
        if (getElement("secCode").classList.toggle("large")) {
            btnExpand.title = "Restore editor";
        } else {
            btnExpand.title = "Expand editor";
        }
        btnExpand.setAttribute("aria-label", btnExpand.title);
        txtXaml.focus();
        scrollCode();
    };

    getElement("btnOpen").onclick = function () {
        getElement("txtFile").click();
    };
    getElement("txtFile").onchange = openFile;

    txtClass.onchange = applyClass;
    txtClass.onkeydown = function (evtKey) {
        if (evtKey.key === "Enter") {
            txtClass.blur();
        }
    };
}

async function openFile() {
    const txtFile = getElement("txtFile");
    const objFile = txtFile.files[0];
    if (!objFile) {
        return;
    }
    try {
        txtXaml.value = await objFile.text();
        txtXaml.oninput();
        txtXaml.focus();
        txtXaml.setSelectionRange(0, 0);
        txtXaml.scrollTop = 0;
        scrollCode();
    } catch {
        showCodeError("Could not read the file. Paste its text into the editor.");
    }
    // reset -> same file can be chosen again
    txtFile.value = "";
}

function applyClass() {
    const strClass = txtClass.value.trim();
    if (!isValidClass(strClass)) {
        txtClass.value = objWindow.objValues["x:Class"] || "";
        showMessage("Enter the class from Visual Studio, for example MyProject.MainWindow.");
        return;
    }
    saveState();
    objWindow.objValues["x:Class"] = strClass;
    showWindow();
    showXaml();
}
