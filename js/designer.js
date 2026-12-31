function getElement(strId) {
    return document.getElementById(strId);
}

const divSurface = getElement("divSurface");
const divContent = getElement("divContent");
const divSelection = getElement("divSelection");
const divGuideX = getElement("divGuideX");
const divGuideY = getElement("divGuideY");
const divTools = getElement("divTools");
const divPath = getElement("divPath");
const divTree = getElement("divTree");
const divType = getElement("divType");
const divFields = getElement("divFields");
const txtToolSearch = getElement("txtToolSearch");
const txtPropertySearch = getElement("txtPropertySearch");
const preXaml = getElement("preXaml");
const preLineNumbers = getElement("preLineNumbers");
const txtXaml = getElement("txtXaml");
const txtClass = getElement("txtClass");

function newControl(intId, intParent, strType) {
    return {
        intId: intId,
        intParent: intParent,
        strType: strType,
        objValues: {},
        objExtra: {},       // bindings, events -> XAML only
        objGridSizes: {},
        arrRaw: [],         // comments, templates, custom elements
        arrCodeOnly: [],    // property names from arrRaw
        arrTexts: [],
        strFormattedText: "",
        blnTemplate: false
    };
}

// first control = main layout
let arrControls = [newControl(0, intWindowId, "Grid"), newControl(1, 0, "Button")];
arrControls[1].objValues = {
    ...objStartValues.Button,
    HorizontalAlignment: "Left",
    VerticalAlignment: "Top"
};
let intSelected = 1;
let intNextId = 2;
let dblZoom = 1;
let blnFit = true;
const arrUndo = [];
const arrRedo = [];

function findControl(intId) {
    if (intId === intWindowId) {
        return objWindow;
    }
    for (const objControl of arrControls) {
        if (objControl.intId === intId) {
            return objControl;
        }
    }
    return null;
}

function getSelected() {
    return findControl(intSelected);
}

function getChildren(objParent) {
    return arrControls.filter(function (objControl) {
        return objControl.intParent === objParent.intId;
    });
}

function isFreeLayout(objControl) {
    return objControl !== null && (objControl.strType === "Grid" || objControl.strType === "Canvas");
}

function containsSelected(objControl) {
    let objSearch = getSelected();
    while (objSearch) {
        if (objSearch === objControl) {
            return true;
        }
        objSearch = findControl(objSearch.intParent);
    }
    return false;
}

function canContain(objControl, strType) {
    if (objControl.strType === "ToolBarTray") {
        return strType === "ToolBar";
    }
    if (arrContainers.includes(objControl.strType)) {
        return true;
    }
    if (!arrSingleContainers.includes(objControl.strType)) {
        return false;
    }
    if (getChildren(objControl).length > 0 || objControl.objValues.Content || objControl.objExtra.Content) {
        return false;
    }
    return !objControl.arrCodeOnly.includes("Content") && !objControl.arrCodeOnly.includes("Child");
}

function findTarget(objControl, strType) {
    let objTarget = objControl;
    while (objTarget && !canContain(objTarget, strType)) {
        objTarget = findControl(objTarget.intParent);
    }
    return objTarget || arrControls[0];
}

function findTargetAt(elTarget, strType) {
    const divHit = elTarget.closest("[data-id]");
    if (!divHit) {
        return arrControls[0];
    }
    return findTarget(findControl(Number(divHit.dataset.id)), strType);
}

function getState() {
    return JSON.stringify({ arrControls: arrControls, intSelected: intSelected, objWindow: objWindow });
}

function saveState() {
    arrUndo.push(getState());
    if (arrUndo.length > 60) {
        arrUndo.shift();
    }
    arrRedo.length = 0;
    updateButtons();
}

function switchState(arrFrom, arrTo) {
    if (arrFrom.length === 0) {
        return;
    }
    arrTo.push(getState());
    const objState = JSON.parse(arrFrom.pop());
    arrControls = objState.arrControls;
    objWindow = objState.objWindow;
    intNextId = 0;
    for (const objControl of arrControls) {
        intNextId = Math.max(intNextId, objControl.intId + 1);
    }
    selectControl(objState.intSelected);
}

function updateButtons() {
    const objParent = findControl(getSelected().intParent);
    const blnFixed = intSelected === 0 || intSelected === intWindowId;
    getElement("btnUndo").disabled = arrUndo.length === 0;
    getElement("btnRedo").disabled = arrRedo.length === 0;
    getElement("btnCenter").disabled = !isFreeLayout(objParent);
    getElement("btnDelete").disabled = blnFixed;
    getElement("btnDuplicate").disabled = blnFixed || objParent.blnTemplate
        || arrSingleContainers.includes(objParent.strType);
}

function showMessage(strText) {
    getElement("pMessage").textContent = strText;
}

function showHint() {
    const arrPlaceholders = [
        "Image", "WebBrowser", "Frame", "WindowsFormsHost", "DocumentViewer", "MediaElement"
    ];
    if (strTool !== "Pointer") {
        showMessage("Click inside the window to place " + strTool + ". Press Esc to cancel.");
    } else if (arrPlaceholders.includes(getSelected().strType)) {
        showMessage("Design placeholder · WPF loads external content at runtime.");
    } else {
        showMessage("Drag a control from the toolbox or double-click to insert it.");
    }
}

function showTree() {
    const intScroll = divTree.scrollTop;
    divTree.replaceChildren();
    showBranch(objWindow, 0);
    divTree.scrollTop = intScroll;

    divPath.replaceChildren();
    let objControl = getSelected();
    while (objControl) {
        const intId = objControl.intId;
        const btnControl = document.createElement("button");
        btnControl.textContent = objControl.objValues.Name || objControl.strType;
        btnControl.onclick = function () {
            selectControl(intId);
        };
        if (divPath.children.length > 0) {
            divPath.prepend("›");
        }
        divPath.prepend(btnControl);
        objControl = findControl(objControl.intParent);
    }
}

function showBranch(objControl, intDepth) {
    const objValues = objControl.objValues;
    const btnControl = document.createElement("button");
    btnControl.innerHTML = getIcon(objControl.strType);
    btnControl.append(objValues.Name || objValues.Header || objControl.strType);
    btnControl.title = objControl.strType + " · " + (objValues.Name || "Unnamed");
    btnControl.classList.toggle("active", objControl === getSelected());
    btnControl.style.paddingLeft = 12 + intDepth * 17 + "px";
    btnControl.onclick = function () {
        selectControl(objControl.intId);
        closePanels();
    };
    divTree.append(btnControl);
    for (const objChild of getChildren(objControl)) {
        showBranch(objChild, intDepth + 1);
    }
}

function selectControl(intId) {
    if (intId !== intSelected) {
        txtPropertySearch.value = "";
        divFields.scrollTop = 0;
        strState = "Normal";
    }
    intSelected = intId;
    // undo: same number, maybe another type
    const arrStates = objStates[getSelected().strType] || [];
    if (!arrStates.includes(strState)) {
        strState = "Normal";
    }
    openTabs(getSelected());
    selectTool("Pointer");
    updateAll();
    const btnActive = divTree.querySelector(".active");
    if (btnActive) {
        btnActive.scrollIntoView({ block: "nearest" });
    }
}

function openTabs(objControl) {
    let objSearch = objControl;
    while (objSearch) {
        if (objSearch.strType === "TabItem") {
            objOpenTabs[objSearch.intParent] = objSearch.intId;
        }
        objSearch = findControl(objSearch.intParent);
    }
}

function showPreview() {
    divContent.replaceChildren(drawControl(arrControls[0]));
    showWindow();
    drawGridLines();
    showSelection();
}

function updateAll() {
    showPreview();
    showTree();
    showProperties();
    showXaml();
    updateButtons();
    showHint();
}

function fitWindow() {
    const divStage = getElement("divStage");
    const divWindow = getElement("divWindow");
    const divSpace = getElement("divSpace");
    const btnZoom = getElement("btnZoom");
    dblZoom = 1;
    btnZoom.title = "Fit window";
    if (blnFit) {
        const dblHorizontal = (divStage.clientWidth - 52) / divWindow.offsetWidth;
        const dblVertical = (divStage.clientHeight - 36) / divWindow.offsetHeight;
        dblZoom = Math.max(0.1, Math.min(dblHorizontal, dblVertical, 1.25));
        btnZoom.title = "Show actual size";
    }
    divWindow.style.transform = "scale(" + dblZoom + ")";
    divSpace.style.width = divWindow.offsetWidth * dblZoom + "px";
    divSpace.style.height = divWindow.offsetHeight * dblZoom + "px";
    getElement("spnZoom").textContent = Math.round(dblZoom * 100) + "%";
    showSelection();
}

function getRectangle(objControl) {
    if (objControl === objWindow) {
        return divSurface.getBoundingClientRect();
    }
    return getElement("control" + objControl.intId).getBoundingClientRect();
}

function isVisible(objControl) {
    return getElement("control" + objControl.intId).getClientRects().length > 0;
}

function showSelection() {
    const objControl = getSelected();
    const blnShown = intSelected > 0 && getElement("control" + intSelected) !== null && isVisible(objControl);
    divSelection.hidden = !blnShown;
    divGuideX.hidden = !blnShown;
    divGuideY.hidden = !blnShown;
    if (!blnShown) {
        return;
    }

    const objRectangle = getRectangle(objControl);
    const objOrigin = divSurface.getBoundingClientRect();
    const intX = Math.round((objRectangle.left - objOrigin.left) / dblZoom);
    const intY = Math.round((objRectangle.top - objOrigin.top) / dblZoom);
    const intWidth = Math.round(objRectangle.width / dblZoom);
    const intHeight = Math.round(objRectangle.height / dblZoom);
    divSelection.style.left = intX - 4 + "px";
    divSelection.style.top = intY - 4 + "px";
    divSelection.style.width = intWidth + 8 + "px";
    divSelection.style.height = intHeight + 8 + "px";
    divSelection.classList.toggle("noCorners", objControl.strType === "TabItem");

    divGuideX.style.width = Math.max(0, intX) + "px";
    divGuideX.style.top = intY + intHeight / 2 + "px";
    divGuideX.firstChild.textContent = intX;
    divGuideX.firstChild.hidden = intX < 55;
    divGuideY.style.height = Math.max(0, intY) + "px";
    divGuideY.style.left = intX + intWidth / 2 + "px";
    divGuideY.firstChild.textContent = intY;
    divGuideY.firstChild.hidden = intY < 40;
}

function limit(dblValue, dblMaximum) {
    return Math.max(0, Math.min(Math.round(dblValue), Math.round(dblMaximum)));
}

function setPosition(objControl, dblX, dblY) {
    const objParent = findControl(objControl.intParent);
    if (!isFreeLayout(objParent) || !isVisible(objControl)) {
        return;
    }
    const objFrame = getRectangle(objParent);
    const objRectangle = getRectangle(objControl);
    const objValues = objControl.objValues;
    const intX = limit(dblX, (objFrame.width - objRectangle.width) / dblZoom);
    const intY = limit(dblY, (objFrame.height - objRectangle.height) / dblZoom);
    if (objParent.strType === "Canvas") {
        const arrMargin = toFourNumbers(objValues.Margin);
        objValues["Canvas.Left"] = String(intX - arrMargin[0]);
        objValues["Canvas.Top"] = String(intY - arrMargin[1]);
        return;
    }

    // Stretch without size would collapse
    const objActual = getActualValues(objControl);
    if (objActual.HorizontalAlignment === "Stretch" && objActual.Width === "Auto") {
        objValues.Width = String(Math.round(objRectangle.width / dblZoom));
    }
    if (objActual.VerticalAlignment === "Stretch" && objActual.Height === "Auto") {
        objValues.Height = String(Math.round(objRectangle.height / dblZoom));
    }
    objValues.HorizontalAlignment = "Left";
    objValues.VerticalAlignment = "Top";
    const intLeft = moveToGridCell(objControl, "Column", intX);
    const intTop = moveToGridCell(objControl, "Row", intY);
    objValues.Margin = intLeft + "," + intTop + ",0,0";
}

// margin starts at the grid cell
function moveToGridCell(objControl, strDirection, intPosition) {
    const objStyle = getComputedStyle(getElement("control" + objControl.intParent));
    let strSizes = objStyle.gridTemplateRows;
    if (strDirection === "Column") {
        strSizes = objStyle.gridTemplateColumns;
    }
    const arrSizes = strSizes.split(" ").map(parseFloat);
    let intCell = 0;
    let dblRest = intPosition;
    while (intCell < arrSizes.length - 1 && dblRest >= arrSizes[intCell]) {
        dblRest -= arrSizes[intCell];
        intCell++;
    }
    const strName = "Grid." + strDirection;
    if (intCell > 0) {
        objControl.objValues[strName] = String(intCell);
    } else {
        delete objControl.objValues[strName];
    }
    return Math.round(dblRest);
}

function placeControl(objControl, evtPointer) {
    const objParent = findControl(objControl.intParent);
    if (!isFreeLayout(objParent)) {
        return;
    }
    const objRectangle = getRectangle(objControl);
    const objFrame = getRectangle(objParent);
    let dblX = objFrame.width / 2;
    let dblY = objFrame.height / 2;
    if (evtPointer) {
        dblX = evtPointer.clientX - objFrame.left;
        dblY = evtPointer.clientY - objFrame.top;
    }
    const dblLeft = (dblX - objRectangle.width / 2) / dblZoom;
    const dblTop = (dblY - objRectangle.height / 2) / dblZoom;
    setPosition(objControl, dblLeft, dblTop);
}

function moveControl(objControl, intDistanceX, intDistanceY) {
    const objRectangle = getRectangle(objControl);
    const objFrame = getRectangle(findControl(objControl.intParent));
    const dblX = (objRectangle.left - objFrame.left) / dblZoom + intDistanceX;
    const dblY = (objRectangle.top - objFrame.top) / dblZoom + intDistanceY;
    setPosition(objControl, dblX, dblY);
}

function addControl(strType, objParent) {
    const objControl = newControl(intNextId, objParent.intId, strType);
    intNextId++;
    arrControls.push(objControl);
    return objControl;
}

function insertControl(strType, objParent, evtPointer) {
    saveState();
    const objControl = addControl(strType, objParent);
    objControl.objValues = { ...objStartValues[strType] };
    if (objParent.strType === "Grid") {
        objControl.objValues.HorizontalAlignment = "Left";
        objControl.objValues.VerticalAlignment = "Top";
    }
    // two tabs, like Visual Studio
    if (strType === "TabControl") {
        addTab(objControl);
        addTab(objControl);
    }
    intSelected = objControl.intId;
    openTabs(objControl);
    showPreview();
    placeControl(objControl, evtPointer);
    showPreview();

    // not on top of each other
    if (!evtPointer && isFreeLayout(objParent)) {
        while (isOnTop(objControl, objParent)) {
            const strBefore = JSON.stringify(objControl.objValues);
            moveControl(objControl, 18, 18);
            showPreview();
            // edge reached
            if (JSON.stringify(objControl.objValues) === strBefore) {
                break;
            }
        }
    }
    selectControl(objControl.intId);
}

function isOnTop(objControl, objParent) {
    const objPlace = getRectangle(objControl);
    for (const objOther of getChildren(objParent)) {
        if (objOther === objControl || !isVisible(objOther)) {
            continue;
        }
        const objOtherPlace = getRectangle(objOther);
        const dblDistanceX = Math.abs(objOtherPlace.left - objPlace.left);
        const dblDistanceY = Math.abs(objOtherPlace.top - objPlace.top);
        if (dblDistanceX < 5 && dblDistanceY < 5) {
            return true;
        }
    }
    return false;
}

function addTab(objTabControl) {
    const objTab = addControl("TabItem", objTabControl);
    objTab.objValues.Header = "TabItem";
    const objGrid = addControl("Grid", objTab);
    objGrid.objValues.Background = "#FFE5E5E5";
    return objTab;
}

function deleteSelected() {
    if (getElement("btnDelete").disabled) {
        return;
    }
    saveState();
    const objControl = getSelected();
    const objParent = findControl(objControl.intParent);
    const intPosition = getChildren(objParent).indexOf(objControl);
    for (const objRaw of objParent.arrRaw) {
        if (objRaw.intPosition > intPosition) {
            objRaw.intPosition--;
        }
    }
    removeControl(objControl);
    objParent.blnTemplate = false;
    selectControl(objParent.intId);
}

function removeControl(objControl) {
    for (const objChild of getChildren(objControl)) {
        removeControl(objChild);
    }
    arrControls.splice(arrControls.indexOf(objControl), 1);
}

function duplicateSelected() {
    if (getElement("btnDuplicate").disabled) {
        return;
    }
    saveState();
    const objCopy = copyControl(getSelected(), getSelected().intParent);
    intSelected = objCopy.intId;
    openTabs(objCopy);
    showPreview();
    moveControl(objCopy, 18, 18);
    selectControl(objCopy.intId);
}

function copyControl(objControl, intParent) {
    const objCopy = structuredClone(objControl);
    objCopy.intId = intNextId;
    objCopy.intParent = intParent;
    intNextId++;
    delete objCopy.objValues.Name;
    arrControls.push(objCopy);
    for (const objChild of getChildren(objControl)) {
        copyControl(objChild, objCopy.intId);
    }
    return objCopy;
}

let objDrag = null;

divSurface.onpointerdown = function (evtPointer) {
    if (!evtPointer.isPrimary || evtPointer.button !== 0) {
        return;
    }
    const elTarget = evtPointer.target;
    const divHit = elTarget.closest("[data-id]");

    if (elTarget.dataset.tab) {
        objOpenTabs[divHit.dataset.id] = Number(elTarget.dataset.tab);
        showPreview();
        if (strTool !== "Pointer") {
            return;
        }
    }
    if (strTool !== "Pointer") {
        insertControl(strTool, findTargetAt(elTarget, strTool), evtPointer);
        return;
    }

    const strCorner = elTarget.dataset.corner || "";
    if (!strCorner && divHit) {
        selectControl(Number(divHit.dataset.id));
    } else if (!strCorner) {
        selectControl(0);
    }
    if (intSelected <= 0 || getSelected().strType === "TabItem") {
        return;
    }
    const objParent = findControl(getSelected().intParent);
    if (!strCorner && !isFreeLayout(objParent)) {
        return;
    }

    const objRectangle = getRectangle(getSelected());
    const objFrame = getRectangle(objParent);
    objDrag = {
        strCorner: strCorner,
        blnMoved: false,
        dblStartX: evtPointer.clientX,
        dblStartY: evtPointer.clientY,
        dblX: (objRectangle.left - objFrame.left) / dblZoom,
        dblY: (objRectangle.top - objFrame.top) / dblZoom,
        dblWidth: objRectangle.width / dblZoom,
        dblHeight: objRectangle.height / dblZoom
    };
    divSurface.setPointerCapture(evtPointer.pointerId);
};

divSurface.onpointermove = function (evtPointer) {
    if (!objDrag || !evtPointer.isPrimary) {
        return;
    }
    const intDistanceX = Math.round((evtPointer.clientX - objDrag.dblStartX) / dblZoom);
    const intDistanceY = Math.round((evtPointer.clientY - objDrag.dblStartY) / dblZoom);
    if (!objDrag.blnMoved) {
        if (intDistanceX === 0 && intDistanceY === 0) {
            return;
        }
        saveState();
        objDrag.blnMoved = true;
    }
    if (objDrag.strCorner) {
        resizeSelected(intDistanceX, intDistanceY);
    } else {
        setPosition(getSelected(), objDrag.dblX + intDistanceX, objDrag.dblY + intDistanceY);
    }
    showPreview();
    showXaml();
};

// opposite side stays in place
function resizeSelected(intDistanceX, intDistanceY) {
    const objControl = getSelected();
    const objFrame = getRectangle(findControl(objControl.intParent));
    const blnLeft = objDrag.strCorner.endsWith("Left");
    const blnTop = objDrag.strCorner.startsWith("top");

    let dblWidth = objDrag.dblWidth + intDistanceX;
    let dblHeight = objDrag.dblHeight + intDistanceY;
    let dblMaximumWidth = objFrame.width / dblZoom - objDrag.dblX;
    let dblMaximumHeight = objFrame.height / dblZoom - objDrag.dblY;
    if (blnLeft) {
        dblWidth = objDrag.dblWidth - intDistanceX;
        dblMaximumWidth = objDrag.dblX + objDrag.dblWidth;
    }
    if (blnTop) {
        dblHeight = objDrag.dblHeight - intDistanceY;
        dblMaximumHeight = objDrag.dblY + objDrag.dblHeight;
    }
    const intWidth = Math.max(4, limit(dblWidth, dblMaximumWidth));
    const intHeight = Math.max(4, limit(dblHeight, dblMaximumHeight));
    objControl.objValues.Width = String(intWidth);
    objControl.objValues.Height = String(intHeight);
    showPreview();

    let dblX = objDrag.dblX;
    let dblY = objDrag.dblY;
    if (blnLeft) {
        dblX += objDrag.dblWidth - intWidth;
    }
    if (blnTop) {
        dblY += objDrag.dblHeight - intHeight;
    }
    setPosition(objControl, dblX, dblY);
}

divSurface.onlostpointercapture = function () {
    if (objDrag && objDrag.blnMoved) {
        showProperties();
    }
    objDrag = null;
};

function closePanels() {
    getElement("secToolbox").classList.remove("open");
    getElement("secProperties").classList.remove("open");
}

getElement("btnToolbox").onclick = function () {
    closePanels();
    getElement("secToolbox").classList.add("open");
};
getElement("btnProperties").onclick = function () {
    closePanels();
    getElement("secProperties").classList.add("open");
};
for (const btnClose of document.querySelectorAll("aside .mobile")) {
    btnClose.onclick = closePanels;
}

getElement("btnPageProperties").onclick = function () {
    switchPage(false);
};
getElement("btnPageDesign").onclick = function () {
    switchPage(true);
};

const btnSort = getElement("btnSort");
btnSort.onclick = function () {
    blnAlphabetical = !blnAlphabetical;
    btnSort.classList.toggle("active", blnAlphabetical);
    btnSort.title = "Sort alphabetically";
    if (blnAlphabetical) {
        btnSort.title = "Group by category";
    }
    showProperties();
};

const btnCollapse = getElement("btnCollapse");
btnCollapse.onclick = function () {
    btnCollapse.title = "Collapse XAML";
    if (getElement("secCode").classList.toggle("small")) {
        btnCollapse.title = "Expand XAML";
    }
    btnCollapse.setAttribute("aria-label", btnCollapse.title);
    scrollCode();
};

getElement("btnZoom").onclick = function () {
    blnFit = !blnFit;
    fitWindow();
};
getElement("btnCenter").onclick = function () {
    saveState();
    placeControl(getSelected());
    updateAll();
};
getElement("btnUndo").onclick = function () {
    switchState(arrUndo, arrRedo);
};
getElement("btnRedo").onclick = function () {
    switchState(arrRedo, arrUndo);
};
getElement("divTitleBar").onclick = function () {
    selectControl(intWindowId);
};
getElement("btnDuplicate").onclick = duplicateSelected;
getElement("btnDelete").onclick = deleteSelected;
getElement("btnCopy").onclick = copyXaml;
txtToolSearch.oninput = showTools;
txtPropertySearch.oninput = function () {
    divFields.scrollTop = 0;
    showProperties();
};

document.onkeydown = function (evtKey) {
    if (blnDraft) {
        return;
    }
    const strKey = evtKey.key.toLowerCase();
    if (strKey === "escape") {
        selectTool("Pointer");
        closePanels();
    }
    if (objDrag || evtKey.altKey) {
        return;
    }

    const blnInput = ["INPUT", "SELECT", "TEXTAREA"].includes(evtKey.target.tagName);
    // no undo of their own
    const blnNoText = ["checkbox", "select-one", "range", "color", "date"].includes(evtKey.target.type);
    const blnControlKey = evtKey.ctrlKey || evtKey.metaKey;
    if (blnControlKey && (!blnInput || blnNoText) && (strKey === "z" || strKey === "y")) {
        evtKey.preventDefault();
        if (strKey === "y" || evtKey.shiftKey) {
            getElement("btnRedo").click();
        } else {
            getElement("btnUndo").click();
        }
        return;
    }
    if (blnInput) {
        return;
    }

    if (blnControlKey && strKey === "d") {
        evtKey.preventDefault();
        duplicateSelected();
    } else if (strKey === "delete") {
        evtKey.preventDefault();
        deleteSelected();
    } else if (strKey.startsWith("arrow") && isFreeLayout(findControl(getSelected().intParent))) {
        evtKey.preventDefault();
        moveWithKey(strKey, evtKey);
    }
};

function moveWithKey(strKey, evtKey) {
    let intDistance = 1;
    if (evtKey.shiftKey) {
        intDistance = 10;
    }
    // key held down = one undo step
    if (!evtKey.repeat) {
        saveState();
    }
    if (strKey === "arrowleft") {
        moveControl(getSelected(), -intDistance, 0);
    } else if (strKey === "arrowright") {
        moveControl(getSelected(), intDistance, 0);
    } else if (strKey === "arrowup") {
        moveControl(getSelected(), 0, -intDistance);
    } else if (strKey === "arrowdown") {
        moveControl(getSelected(), 0, intDistance);
    }
    updateAll();
}

window.onbeforeunload = function (evtClose) {
    if (arrUndo.length > 0 || blnDraft) {
        evtClose.preventDefault();
    }
};

connectEditor();
showTools();
showPreview();
placeControl(getSelected());
updateAll();
new ResizeObserver(fitWindow).observe(getElement("divStage"));
