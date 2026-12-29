const SYMBOLS = {
  w: { K: "\u2654", Q: "\u2655", R: "\u2656", B: "\u2657", N: "\u2658", P: "\u2659" },
  b: { K: "\u265A", Q: "\u265B", R: "\u265C", B: "\u265D", N: "\u265E", P: "\u265F" }
};
const VALUES = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 2e4 };
const FILES = "abcdefgh";
function initialBoard() {
  const back = ["R", "N", "B", "Q", "K", "B", "N", "R"];
  return [
    back.map((type) => ({ type, color: "b" })),
    Array.from({ length: 8 }, () => ({ type: "P", color: "b" })),
    ...Array.from({ length: 4 }, () => Array(8).fill(null)),
    Array.from({ length: 8 }, () => ({ type: "P", color: "w" })),
    back.map((type) => ({ type, color: "w" }))
  ];
}
function newState() {
  return { board: initialBoard(), turn: "w", castling: { wK: true, wQ: true, bK: true, bQ: true }, enPassant: null, halfmove: 0, fullmove: 1 };
}
function cloneBoard(board) {
  return board.map((row) => row.map((piece) => piece ? { ...piece } : null));
}
function cloneState(state) {
  return { board: cloneBoard(state.board), turn: state.turn, castling: { ...state.castling }, enPassant: state.enPassant ? { ...state.enPassant } : null, halfmove: state.halfmove, fullmove: state.fullmove };
}
function inside(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}
function other(color) {
  return color === "w" ? "b" : "w";
}
function sameSquare(a, b) {
  return a.r === b.r && a.c === b.c;
}
function squareName(s) {
  return `${FILES[s.c]}${8 - s.r}`;
}
function kingSquare(state, color) {
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = state.board[r][c];
    if (p?.type === "K" && p.color === color) return { r, c };
  }
  return null;
}
function attacked(state, target, by) {
  const pawnDir = by === "w" ? -1 : 1;
  for (const dc of [-1, 1]) {
    const r = target.r - pawnDir, c = target.c - dc;
    if (inside(r, c)) {
      const p = state.board[r][c];
      if (p?.color === by && p.type === "P") return true;
    }
  }
  for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
    const r = target.r + dr, c = target.c + dc;
    if (inside(r, c)) {
      const p = state.board[r][c];
      if (p?.color === by && p.type === "N") return true;
    }
  }
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let r = target.r + dr, c = target.c + dc;
    while (inside(r, c)) {
      const p = state.board[r][c];
      if (p) {
        if (p.color === by && (p.type === "R" || p.type === "Q")) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let r = target.r + dr, c = target.c + dc;
    while (inside(r, c)) {
      const p = state.board[r][c];
      if (p) {
        if (p.color === by && (p.type === "B" || p.type === "Q")) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const r = target.r + dr, c = target.c + dc;
    if (inside(r, c)) {
      const p = state.board[r][c];
      if (p?.color === by && p.type === "K") return true;
    }
  }
  return false;
}
function inCheck(state, color) {
  const king = kingSquare(state, color);
  return king ? attacked(state, king, other(color)) : true;
}
function pseudoMoves(state, from) {
  const piece = state.board[from.r][from.c];
  if (!piece) return [];
  const moves = [];
  const add = (r, c, extra = {}) => {
    if (!inside(r, c)) return;
    const target = state.board[r][c];
    if (!target || target.color !== piece.color) moves.push({ from: { ...from }, to: { r, c }, captured: target, ...extra });
  };
  const slide = (dr, dc) => {
    let r = from.r + dr, c = from.c + dc;
    while (inside(r, c)) {
      const target = state.board[r][c];
      if (!target) moves.push({ from: { ...from }, to: { r, c }, captured: null });
      else {
        if (target.color !== piece.color) moves.push({ from: { ...from }, to: { r, c }, captured: target });
        break;
      }
      r += dr;
      c += dc;
    }
  };
  if (piece.type === "R" || piece.type === "Q") {
    slide(-1, 0);
    slide(1, 0);
    slide(0, -1);
    slide(0, 1);
  }
  if (piece.type === "B" || piece.type === "Q") {
    slide(-1, -1);
    slide(-1, 1);
    slide(1, -1);
    slide(1, 1);
  }
  if (piece.type === "N") for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) add(from.r + dr, from.c + dc);
  if (piece.type === "K") {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) add(from.r + dr, from.c + dc);
    const row = piece.color === "w" ? 7 : 0;
    const enemy = other(piece.color);
    if (from.r === row && from.c === 4 && !inCheck(state, piece.color)) {
      const kingRight = piece.color === "w" ? state.castling.wK : state.castling.bK;
      const queenRight = piece.color === "w" ? state.castling.wQ : state.castling.bQ;
      if (kingRight && !state.board[row][5] && !state.board[row][6] && state.board[row][7]?.type === "R" && state.board[row][7]?.color === piece.color && !attacked(state, { r: row, c: 5 }, enemy) && !attacked(state, { r: row, c: 6 }, enemy)) moves.push({ from: { ...from }, to: { r: row, c: 6 }, castle: "K" });
      if (queenRight && !state.board[row][1] && !state.board[row][2] && !state.board[row][3] && state.board[row][0]?.type === "R" && state.board[row][0]?.color === piece.color && !attacked(state, { r: row, c: 3 }, enemy) && !attacked(state, { r: row, c: 2 }, enemy)) moves.push({ from: { ...from }, to: { r: row, c: 2 }, castle: "Q" });
    }
  }
  if (piece.type === "P") {
    const dir = piece.color === "w" ? -1 : 1, start = piece.color === "w" ? 6 : 1, promo = piece.color === "w" ? 0 : 7;
    const one = from.r + dir;
    if (inside(one, from.c) && !state.board[one][from.c]) {
      if (one === promo) for (const promotion of ["Q", "R", "B", "N"]) moves.push({ from: { ...from }, to: { r: one, c: from.c }, promotion });
      else moves.push({ from: { ...from }, to: { r: one, c: from.c } });
      const two = from.r + 2 * dir;
      if (from.r === start && !state.board[two][from.c]) moves.push({ from: { ...from }, to: { r: two, c: from.c } });
    }
    for (const dc of [-1, 1]) {
      const r = from.r + dir, c = from.c + dc;
      if (!inside(r, c)) continue;
      const target = state.board[r][c];
      if (target && target.color !== piece.color) {
        if (r === promo) for (const promotion of ["Q", "R", "B", "N"]) moves.push({ from: { ...from }, to: { r, c }, promotion, captured: target });
        else moves.push({ from: { ...from }, to: { r, c }, captured: target });
      } else if (state.enPassant && state.enPassant.r === r && state.enPassant.c === c) {
        moves.push({ from: { ...from }, to: { r, c }, enPassant: { r: from.r, c }, captured: { type: "P", color: other(piece.color) } });
      }
    }
  }
  return moves;
}
function applyMove(state, move) {
  const next = cloneState(state);
  const piece = next.board[move.from.r][move.from.c];
  if (!piece) return next;
  const target = next.board[move.to.r][move.to.c];
  next.board[move.from.r][move.from.c] = null;
  next.board[move.to.r][move.to.c] = move.promotion ? { type: move.promotion, color: piece.color } : piece;
  if (move.enPassant) next.board[move.enPassant.r][move.enPassant.c] = null;
  if (move.castle) {
    const row = move.from.r;
    if (move.castle === "K") {
      next.board[row][5] = next.board[row][7];
      next.board[row][7] = null;
    } else {
      next.board[row][3] = next.board[row][0];
      next.board[row][0] = null;
    }
  }
  if (piece.type === "K") {
    if (piece.color === "w") {
      next.castling.wK = false;
      next.castling.wQ = false;
    } else {
      next.castling.bK = false;
      next.castling.bQ = false;
    }
  }
  if (piece.type === "R") {
    if (piece.color === "w" && move.from.r === 7 && move.from.c === 0) next.castling.wQ = false;
    if (piece.color === "w" && move.from.r === 7 && move.from.c === 7) next.castling.wK = false;
    if (piece.color === "b" && move.from.r === 0 && move.from.c === 0) next.castling.bQ = false;
    if (piece.color === "b" && move.from.r === 0 && move.from.c === 7) next.castling.bK = false;
  }
  if (target?.type === "R") {
    if (target.color === "w" && move.to.r === 7 && move.to.c === 0) next.castling.wQ = false;
    if (target.color === "w" && move.to.r === 7 && move.to.c === 7) next.castling.wK = false;
    if (target.color === "b" && move.to.r === 0 && move.to.c === 0) next.castling.bQ = false;
    if (target.color === "b" && move.to.r === 0 && move.to.c === 7) next.castling.bK = false;
  }
  next.enPassant = null;
  if (piece.type === "P" && Math.abs(move.to.r - move.from.r) === 2) next.enPassant = { r: (move.to.r + move.from.r) / 2, c: move.from.c };
  next.halfmove = piece.type === "P" || target || move.enPassant ? 0 : next.halfmove + 1;
  if (state.turn === "b") next.fullmove += 1;
  next.turn = other(state.turn);
  return next;
}
function legalMoves(state, color = state.turn) {
  const effective = color === state.turn ? state : { ...state, turn: color };
  const moves = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = effective.board[r][c];
    if (!p || p.color !== color) continue;
    for (const move of pseudoMoves(effective, { r, c })) {
      const next = applyMove(effective, move);
      if (!inCheck(next, color)) moves.push(move);
    }
  }
  return moves;
}
function materialEval(state) {
  let score = 0;
  const center = [[3, 3], [3, 4], [4, 3], [4, 4]];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = state.board[r][c];
    if (!p) continue;
    let value = VALUES[p.type];
    if (p.type === "P") value += (p.color === "w" ? 6 - r : r - 1) * 7;
    if ((p.type === "N" || p.type === "B") && center.some(([rr, cc]) => Math.abs(r - rr) <= 1 && Math.abs(c - cc) <= 1)) value += 18;
    score += (p.color === "w" ? 1 : -1) * value;
  }
  return score;
}
function terminalScore(state) {
  const moves = legalMoves(state);
  if (moves.length) return null;
  if (inCheck(state, state.turn)) return state.turn === "w" ? -999999 : 999999;
  return 0;
}
function search(state, depth, alpha, beta) {
  const terminal = terminalScore(state);
  if (terminal !== null) return terminal;
  if (depth <= 0) return materialEval(state);
  const moves = legalMoves(state);
  if (state.turn === "w") {
    let best2 = -Infinity;
    for (const move of moves) {
      best2 = Math.max(best2, search(applyMove(state, move), depth - 1, alpha, beta));
      alpha = Math.max(alpha, best2);
      if (beta <= alpha) break;
    }
    return best2;
  }
  let best = Infinity;
  for (const move of moves) {
    best = Math.min(best, search(applyMove(state, move), depth - 1, alpha, beta));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}
function aiMove(state, level) {
  const moves = legalMoves(state);
  if (!moves.length) return null;
  if (level === 1) return moves[Math.floor(Math.random() * moves.length)];
  const depth = level === 2 ? 2 : 3;
  let best = Infinity, bestMoves = [];
  for (const move of moves) {
    const next = applyMove(state, move);
    const score = search(next, depth - 1, -Infinity, Infinity) + (Math.random() - 0.5) * (level === 2 ? 18 : 3);
    if (score < best - 1) {
      best = score;
      bestMoves = [move];
    } else if (Math.abs(score - best) < 1) bestMoves.push(move);
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? moves[0];
}
function notation(before, move, after) {
  const piece = before.board[move.from.r][move.from.c];
  if (!piece) return "";
  if (move.castle) return move.castle === "K" ? "O-O" : "O-O-O";
  const capture = Boolean(move.captured || move.enPassant);
  const prefix = piece.type === "P" ? capture ? FILES[move.from.c] : "" : piece.type;
  const check = inCheck(after, after.turn);
  const mate = check && legalMoves(after).length === 0;
  return `${prefix}${capture ? "x" : ""}${squareName(move.to)}${move.promotion ? `=${move.promotion}` : ""}${mate ? "#" : check ? "+" : ""}`;
}
export {
  applyMove,
  inCheck,
  legalMoves,
  materialEval,
  newState,
  notation
};
