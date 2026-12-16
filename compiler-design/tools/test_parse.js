// Textbook checks for assets/cd-parse.js (Dragon book values).
var CD = require("./load.js"); var T = global.__T; var P = CD.eng.parse;
function G(t) { return P.parseGrammar(t); }
function toks(g, s) { return P.tokenizeInput(s, g).toks; }

// ---- C token counting
T.eq("tok printf", P.tokenizeC('printf("i = %d, &i = %x", i, &i);').count, 10);
T.eq("tok main", P.tokenizeC('int main() { int a = 10, b = 20; printf("sum is :%d", a+b); return 0; }').count, 27);
T.eq("tok x+++y", P.tokenizeC("x+++y").tokens.map(function (t) { return t.text; }), ["x", "++", "+", "y"]);
T.eq("tok comment", P.tokenizeC("a = b /* c + d */ + e; // x").count, 6);
T.eq("tok -->", P.tokenizeC("while (x-->0)").tokens.map(function (t) { return t.text; }), ["while", "(", "x", "--", ">", "0", ")"]);
T.eq("tok 2a error", P.tokenizeC("int 2a;").errors.length, 1);
T.eq("tok unterminated str", P.tokenizeC('char *s = "abc;').errors.length, 1);
T.eq("tok illegal @", P.tokenizeC("a = b @ c;").errors.length, 1);
T.eq("tok pp skipped", P.tokenizeC("#include <stdio.h>\nint x;").count, 3);
T.eq("tok char const", P.tokenizeC("c = '\\n';").count, 4);

// ---- FIRST / FOLLOW (left-recursive expression grammar)
var g1 = G("E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id");
var f1 = P.firstFollow(g1);
T.eq("FIRST E", f1.FIRST.E, ["(", "id"]);
T.eq("FOLLOW E", f1.FOLLOW.E, ["+", ")", "$"]);
T.eq("FOLLOW T", f1.FOLLOW.T, ["+", "*", ")", "$"]);
T.eq("FOLLOW F", f1.FOLLOW.F, ["+", "*", ")", "$"]);

// ---- LL(1) grammar
var g2 = G("E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> ( E ) | id");
var f2 = P.firstFollow(g2);
T.eq("FIRST E'", f2.FIRST["E'"], ["+", "ε"]);
T.eq("FIRST T'", f2.FIRST["T'"], ["*", "ε"]);
T.eq("FOLLOW E'", f2.FOLLOW["E'"], [")", "$"]);
T.eq("FOLLOW T", f2.FOLLOW.T, ["+", ")", "$"]);
T.eq("FOLLOW F (LL)", f2.FOLLOW.F, ["+", "*", ")", "$"]);
var t2 = P.ll1(g2);
T.eq("LL1 ok", t2.isLL1, true);
T.eq("LL1 M[E',)]", t2.M["E'"][")"], [3]);
T.eq("LL1 M[T',+]", t2.M["T'"]["+"], [6]);
T.eq("LL1 filled", t2.filled, 13);
var p2 = P.ll1Parse(g2, t2, toks(g2, "id + id * id"));
T.eq("LL1 parse accept", p2.accepted, true);
T.eq("LL1 parse steps", p2.steps.length, 17);
T.eq("LL1 not for left-rec", P.ll1(g1).isLL1, false);
var gIf = G("S -> i E t S S' | a\nS' -> e S | ε\nE -> b");
var tIf = P.ll1(gIf);
T.eq("dangling else LL1 conflict", tIf.conflicts.map(function (c) { return c.nt + "," + c.t; }), ["S',e"]);

// ---- LR family
var lr0 = P.lr(g1, "lr0"), slr = P.lr(g1, "slr");
T.eq("expr LR0 states", lr0.states.length, 12);
T.eq("expr LR0 conflicts", lr0.ok, false);
T.eq("expr SLR ok", slr.ok, true);
T.eq("expr SLR I0 on id", slr.ACTION[0].id.map(function (a) { return a.t + a.n; }), ["s5"]);
var ps = P.lrParse(g1, slr, toks(g1, "id * id + id"));
T.eq("SLR parse", [ps.accepted, ps.shifts, ps.reduces], [true, 5, 8]);
T.eq("rm derivation start", ps.derivation.slice(0, 3), ["E", "E + T", "E + F"]);

var g3 = G("S -> L = R | R\nL -> * R | id\nR -> L");
T.eq("LR(0) L=R SLR conflict", [P.lr(g3, "slr").sr, P.lr(g3, "slr").rr], [1, 0]);
T.eq("L=R LALR ok", P.lr(g3, "lalr").ok, true);
T.eq("L=R states", [P.lr(g3, "lr0").states.length, P.lr(g3, "lalr").states.length, P.lr(g3, "clr").states.length], [10, 10, 14]);

var g4 = G("S -> C C\nC -> c C | d");
T.eq("CC states", [P.lr(g4, "lr0").states.length, P.lr(g4, "clr").states.length, P.lr(g4, "lalr").states.length], [7, 10, 7]);
T.eq("CC LR0 ok", P.lr(g4, "lr0").ok, true);

var g5 = G("S -> a A d | b B d | a B e | b A e\nA -> c\nB -> c");
T.eq("LALR RR conflict", [P.lr(g5, "clr").ok, P.lr(g5, "lalr").rr, P.lr(g5, "lalr").sr, P.lr(g5, "slr").rr > 0], [true, 2, 0, true]);

var g6 = G("S -> i E t S | i E t S e S | a\nE -> b");
T.eq("dangling else SLR S/R", [P.lr(g6, "slr").sr, P.lr(g6, "clr").sr > 0], [1, true]);
var gA = G("E -> E + E | E * E | id");
T.eq("ambiguous LR conflicts", P.lr(gA, "clr").sr, 4);

// ---- ambiguity
T.eq("parse trees id+id*id", P.countParses(gA, toks(gA, "id + id * id"), 4).count, 2);
T.eq("parse trees 4 ids", P.countParses(gA, toks(gA, "id+id+id+id"), 4).count, 5);
T.eq("parse trees unambig", P.countParses(g1, toks(g1, "id + id * id"), 4).count, 1);
var gS = G("S -> a S | S a | a");
T.eq("aSa trees aaa", P.countParses(gS, toks(gS, "a a a"), 9).count, 4);

// ---- transforms
T.eq("leftrec", P.grammarText(P.leftRec(g1).G), "E → T E'\nE' → + T E' | ε\nT → F T'\nT' → * F T' | ε\nF → ( E ) | id");
T.eq("indirect leftrec", P.grammarText(P.leftRec(G("S -> A a | b\nA -> A c | S d | ε")).G), "S → A a | b\nA → b d A' | A'\nA' → c A' | a d A' | ε");
T.eq("leftfactor", P.grammarText(P.leftFactor(g6).G), "S → i E t S S' | a\nS' → ε | e S\nE → b");

// ---- operator precedence
var op = P.opPrec(g1);
T.eq("op grammar", op.isOpGrammar, true);
T.eq("op rel + +", op.rel["+"]["+"], [">"]);
T.eq("op rel + *", op.rel["+"]["*"], ["<"]);
T.eq("op rel ( )", op.rel["("][")"], ["="]);
T.eq("op LEADING E", op.LEADING.E, ["+", "*", "(", "id"]);
T.eq("op funcs exist", !!op.funcs && op.funcs.f["+"] > op.funcs.g["+"] && op.funcs.f["+"] < op.funcs.g["*"], true);
T.eq("op parse", P.opParse(g1, op, toks(g1, "id + id * id")).accepted, true);
T.eq("not op grammar", P.opPrec(G("S -> A B\nA -> a\nB -> b")).isOpGrammar, false);

// ---- SDT
var s1 = G("E -> E + T { print('+') } | T\nT -> T * F { print('*') } | F\nF -> num { print($1) }");
T.eq("SDT postfix", P.sdtRun(s1, toks(s1, "2 + 3 * 4")).output, ["2", "3", "4", "*", "+"]);
var s2 = G("E -> E + T { $$ = $1 + $3 } | T { $$ = $1 }\nT -> T * F { $$ = $1 * $3 } | F { $$ = $1 }\nF -> num { $$ = $1 } | ( E ) { $$ = $2 }");
T.eq("SDT value", P.sdtRun(s2, toks(s2, "2 + 3 * 4")).value, 14);
T.eq("SDT value parens", P.sdtRun(s2, toks(s2, "(2 + 3) * 4")).value, 20);
var s3 = G("E -> T R\nR -> + T { print('+') } R | ε\nT -> num { print(num.lexval) }");
T.eq("SDT embedded", P.sdtRun(s3, toks(s3, "9 + 5 + 2")).output, ["9", "5", "+", "2", "+"]);
var s4 = G("E -> E # T { E.val = E1.val * T.val } | T { E.val = T.val }\nT -> T & F { T.val = T1.val + F.val } | F { T.val = F.val }\nF -> num { F.val = num.lexval }");
T.eq("SDT named attrs", P.sdtRun(s4, toks(s4, "2 # 3 & 5 # 6 & 4")).value, 160);
var s5 = G("D -> T { L.inh = T.type } L\nT -> int { T.type = 'int' } | float { T.type = 'float' }\nL -> { L1.inh = L.inh } L , id { print(id.name + ':' + L.inh) } | id { print(id.name + ':' + L.inh) }");
T.eq("SDT inherited", P.sdtRun(s5, toks(s5, "float id=x , id=y")).output, ["x:float", "y:float"]);
