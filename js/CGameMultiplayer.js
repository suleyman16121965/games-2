function CGameMultiplayer(oData, szRole) {
    this._szRole = szRole || "player1";
    this._bMyTurn = (this._szRole === "player1");
    CGameSingle.call(this, oData);
}

CGameMultiplayer.prototype = Object.create(CGameSingle.prototype);
CGameMultiplayer.prototype.constructor = CGameMultiplayer;

CGameMultiplayer.prototype._startGame = function () {
    CGameSingle.prototype._startGame.call(this);
    if (this._szRole === "player1") {
        this._szWhiteName = "Sen (Kirmizi)";
        this._szBlackName = "Rakip (Beyaz)";
    } else {
        this._szWhiteName = "Rakip (Kirmizi)";
        this._szBlackName = "Sen (Beyaz)";
    }
    if (s_oInterface) s_oInterface.setPlayersInfo(this._szWhiteName, this._szBlackName);
    this._updateInputLock();
};

CGameMultiplayer.prototype._updateInputLock = function () {
    var bMyTurn;
    if (this._szRole === "player1") {
        bMyTurn = this._bTurnPlayer1;
    } else {
        bMyTurn = !this._bTurnPlayer1;
    }
    this._bMyTurn = bMyTurn;
    if (s_oInterface) {
        if (bMyTurn) {
            s_oInterface.setVisibleButDice(true);
        } else {
            s_oInterface.setVisibleButDice(false);
        }
    }
};

CGameMultiplayer.prototype.changeTurn = function () {
    CGameSingle.prototype.changeTurn.call(this);
    this._updateInputLock();
};
CGameMultiplayer.prototype.rollDice = function () {
    if (!this._bMyTurn) {
        console.log("[MP] rollDice blocked - not my turn");
        return;
    }
    CGameSingle.prototype.rollDice.call(this);
    var self = this;
    setTimeout(function() {
        var d1 = s_oGame._iDice1 || self._iDice1 || 1;
        var d2 = s_oGame._iDice2 || self._iDice2 || 1;
        window.parent.postMessage({
            type: "roll",
            dice1: d1,
            dice2: d2,
            turnPlayer1: s_oGame._bTurnPlayer1
        }, "*");
        console.log("[MP] roll sent", d1, d2);
    }, 100);
CGameMultiplayer.prototype.onClickedTriangle = function (aPossibleMove) {
    if (!this._bMyTurn) {
        console.log("[MP] move blocked - not my turn");
        return;
    }
    var iTriangleSource = this._oCurrentPiece ? this._oCurrentPiece.getTriangle() : -1;
    try {
        window.parent.postMessage({
            type: "move",
            from: iTriangleSource,
            to: aPossibleMove.iFocusTriangle,
            moveTriangle: aPossibleMove.aMoveTriangle,
            color: this._oCurrentPiece ? this._oCurrentPiece.getColor() : null,
            turnPlayer1: this._bTurnPlayer1
        }, "*");
        console.log("[MP] move sent from", iTriangleSource, "to", aPossibleMove.iFocusTriangle);
    } catch (e) {}
    CGameSingle.prototype.onClickedTriangle.call(this, aPossibleMove);
};

CGameMultiplayer.prototype.applyOpponentRoll = function (data) {
    if (this._bMyTurn) return;
    console.log("[MP] applying opponent roll", data);
    s_oGame._iDice1 = data.dice1;
    s_oGame._iDice2 = data.dice2;
    s_oGame._bDice1 = true;
    s_oGame._bDice2 = true;
    s_oGame._bDoubleDice = (data.dice1 === data.dice2);
    s_oGame._iPlayerDice = s_oGame._bDoubleDice ? data.dice1 * 4 : data.dice1 + data.dice2;
    try {
        s_oGame._oWhiteDices.fadeOutTween();
        s_oGame._oRedDices.fadeOutTween();
        if (data.turnPlayer1) { s_oGame._oWhiteDices.show(); } else { s_oGame._oRedDices.show(); }
    } catch (e) {}
    try { s_oGame._oInterface.setVisibleButDice(false); s_oGame.updateInput(); } catch (e) {}
};

CGameMultiplayer.prototype.applyOpponentMove = function (data) {
    if (this._bMyTurn) return;
    console.log("[MP] applying opponent move", data);
    try {
        var iFrom = data.from;
        var iTo = data.to;
        var aMoveTriangle = (data.moveTriangle && data.moveTriangle.length) ? data.moveTriangle : [iTo];
        var oPiece = null;
        if (iFrom === -1 || iFrom === 24) {
            var iBarIdx = (data.color === WHITE_PIECE) ? BAR_UP : BAR_DOWN;
            if (s_oGame._aBar[iBarIdx] && s_oGame._aBar[iBarIdx].getNumPieces() > 0) {
                oPiece = s_oGame._aBar[iBarIdx].getLastPiece();
            }
        } else {
            if (s_oGame._aTriangle[iFrom] && s_oGame._aTriangle[iFrom].getNumPieces() > 0) {
                oPiece = s_oGame._aTriangle[iFrom].getLastPiece();
            }
        }
        if (!oPiece) { console.warn("[MP] piece not found at", iFrom); return; }
        s_oGame._oCurrentPiece = oPiece;
        s_oGame._bPieceClicked = true;
        var oPossibleMove = {
            iFocusTriangle: iTo,
            aMoveTriangle: aMoveTriangle.slice(),
            cost: Math.abs((iFrom < 0 ? 0 : iFrom) - (iTo < 0 ? 0 : iTo)),
            iDiceDisable: -1
        };
        CGameSingle.prototype.onClickedTriangle.call(s_oGame, oPossibleMove);
    } catch (e) { console.error("[MP] applyOpponentMove error:", e); }
};

window.addEventListener("message", function (e) {
    if (!s_oGame || !(s_oGame instanceof CGameMultiplayer)) return;
    var d = e.data;
    if (!d || !d.type) return;
    if (d.type === "applyRoll") { s_oGame.applyOpponentRoll(d.dice || d); }
    else if (d.type === "applyMove") { s_oGame.applyOpponentMove(d.move || d); }
});
