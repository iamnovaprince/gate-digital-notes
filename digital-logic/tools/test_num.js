// Number-representation engine checks (exact arithmetic) against textbook / IEEE 754 values.
var DL = require("./load.js"), N = DL.eng.num, T = global.__T;
var D = N.parseDecimal;
// parsing and base conversion
T.eq("parse 0.1", N.qStr(D("0.1")), "1/10");
T.eq("parse 1e-40", N.qStr(D("1e-40")), "1/" + "1" + "0".repeat(40));
T.eq("parse -13.625", N.qStr(D("-13.625")), "-109/8");
T.eq("255.8125 -> 2", N.toBase(D("255.8125"), 2).str, "11111111.1101");
T.eq("0.1 -> 2 repeating", N.toBase(D("0.1"), 2).str, "0.0(0011)");
T.eq("(3A.F)16 -> 8", N.convert("3A.F", 16, 8), "72.74");
T.eq("(3A.F)16 grouping", N.groupRoute("3A.F", 16, 8).result, "72.74");
T.eq("(101.101)2 -> 10", N.convert("101.101", 2, 10), "5.625");
T.eq("1/3 -> 3", N.toBase(N.Q(1n, 3n), 3).str, "0.1");
T.eq("(0.2)10 -> 5", N.convert("0.2", 10, 5), "0.1");
T.eq("(1234)10 -> 16", N.convert("1234", 10, 16), "4D2");
T.eq("(777)8 -> 2", N.convert("777", 8, 2), "111111111");
// unknown radix
T.eq("(121)r = (144)8", N.solveRadix("find r: (121)r = (144)8").valid, [9]); // (r+1)^2 = 100
T.eq("(224)r = (13)r^2", N.solveRadix("find r: (224)r = (13)r ^ 2").valid, [5]);
T.eq("sqrt form", N.solveRadix("find r: sqrt((224)r) = (13)r").valid, [5]);
T.eq("(312)r = (82)10", N.solveRadix("find r: (312)r = (82)10").valid, [5]);
T.eq("identity", N.solveRadix("find r: (11)r * (11)r = (121)r").identity, true);
T.eq("no base", N.solveRadix("find r: (10)r = (7)10").valid, [7]);
// codes
T.eq("gray 1011", N.gray("1011"), "1110");
T.eq("gray -> bin", N.grayToBin("1110"), "1011");
T.eq("excess-3 of 7", N.excess3("7")[0], "1010");
T.eq("BCD 59", N.bcd("59").join(" "), "0101 1001");
T.eq("2421 of 6", N.code2421("6")[0], "1100");
T.eq("hamming(7,4) 1011", N.hammingEncode("1011").code, "0110011");
var hc = N.hammingCheck("0110111");
T.eq("hamming syndrome", [hc.syndrome, hc.corrected, hc.data], [5, "0110011", "1011"]);
T.eq("hamming 8 data bits -> 12", N.hammingEncode("11000011").n, 12);
T.eq("hamming dist", N.hammingDist("1011", "0110").d, 3);
T.eq("parity", N.parity("1011"), { ones: 3, even: 1, odd: 0 });
// signed
T.eq("-37 in 8-bit 2's", N.encodeAll(-37, 8).twos, "11011011");
T.eq("-37 in 8-bit 1's", N.encodeAll(-37, 8).ones, "11011010");
T.eq("-37 sign-mag", N.encodeAll(-37, 8).sm, "10100101");
T.eq("-128 not in 1's", N.encodeAll(-128, 8).ones, null);
T.eq("interpret 10000000", [N.interpret("10000000").twos, N.interpret("10000000").sm, N.interpret("10000000").ones, N.interpret("10000000").excess].map(String), ["-128", "0", "-127", "0"]);
var o = N.addSub("100", "50", "+", 8);
T.eq("100+50 overflow", [o.V, o.C, String(o.result)], [1, 0, "-106"]);
var s = N.addSub("-75", "60", "-", 8);
T.eq("-75-60 overflow", [s.V, String(s.result)], [1, "121"]);
var t = N.addSub("-5", "-3", "+", 4);
T.eq("-5 + -3 in 4 bits", [t.sum, t.C, t.V], ["1000", 1, 0]);
var e1 = N.onesAdd("-5", "7", "+", 4);
T.eq("1's end-around", [e1.raw, e1.carry, e1.result, String(e1.value)], ["0001", 1, "0010", "2"]);
T.eq("sext", N.sext("1011", 8), "11111011");
// Booth
var b = N.booth(13n, -6n, 5);
T.eq("booth 13 x -6", [String(b.product), b.ok, b.adds, b.subs], ["-78", true, 1, 2]);
T.eq("booth recode -6", b.recoded, [0, -1, 1, -1, 0]);
T.eq("booth -7 x -7 (4 bits)", String(N.booth(-7n, -7n, 4).product), "49");
T.eq("bit pair", N.bitPair(-6n, 6).groups.map(function (g) { return g.digit; }), [-2, -1, 0]);
// fixed point
var fx = N.fixedEncode(D("2.7"), 4, 4, true);
T.eq("Q4.4 2.7", [fx.trunc.bits, fx.round.bits], ["0010.1011", "0010.1011"]);
T.eq("Q4.4 -1.3 trunc/round", [N.fixedEncode(D("-1.3"), 4, 4, true).trunc.bits, N.fixedEncode(D("-1.3"), 4, 4, true).round.bits], ["1110.1011", "1110.1011"]);
T.eq("Q4.4 decode", N.qStr(N.fixedDecode("11110100", 4, 4, true)), "-3/4");
T.eq("Q4.4 overflow", N.fixedEncode(D("8"), 4, 4, true).round.overflow, true);
// IEEE 754
var S = N.fmt("single"), Dd = N.fmt("double"), H = N.fmt("half");
function enc(x, f) { return N.fpEncode(N.parseFpInput(x), f).hex; }
T.eq("-13.625 single", enc("-13.625", S), "0xC15A0000");
T.eq("0.1 single", enc("0.1", S), "0x3DCCCCCD");
T.eq("1.0 single", enc("1", S), "0x3F800000");
T.eq("1e-40 denormal", [enc("1e-40", S), N.fpEncode(D("1e-40"), S).cls], ["0x000116C2", "denormal"]);
T.eq("3.5e38 -> inf", enc("3.5e38", S), "0x7F800000");
T.eq("0.1 double", enc("0.1", Dd), "0x3FB999999999999A");
T.eq("65504 half", enc("65504", H), "0x7BFF");
T.eq("65520 half -> inf", enc("65520", H), "0x7C00");
T.eq("decode +inf", N.fpDecode(0x7F800000n, S).cls, "inf");
T.eq("decode NaN", N.fpDecode(0x7FC00000n, S).cls, "nan");
T.eq("decode -2.5", N.qStr(N.fpDecode(0xC0200000n, S).value), "-5/2");
T.eq("min denormal single", N.qCmp(N.fpDecode(1n, S).value, N.qPow2(-149)), 0);
var X = N.fpExtremes(S);
T.eq("single extremes", [N.qSci(X.maxFinite, 8), N.qCmp(X.minNormal, N.qPow2(-126)), N.qCmp(X.eps, N.qPow2(-23))], ["3.4028235e38", 0, 0]);
T.eq("half max", N.qStr(N.fpExtremes(H).maxFinite), "65504");
T.eq("double min normal", N.qCmp(N.fpExtremes(Dd).minNormal, N.qPow2(-1022)), 0);
T.eq("tie to even", [enc("16777217", S), enc("16777219", S)], ["0x4B800000", "0x4B800002"]);
// custom: 1 | 6 | 9, bias 31, hidden 1.f
var C = N.fmt({ E: 6, F: 9, bias: 31 });
T.eq("custom 1|6|9 -6.25", enc("-6.25", C), "0xC320");
T.eq("custom max", N.qStr(N.fpExtremes(C).maxFinite), String(1023n * (1n << 22n)));
// custom with 0.1f normalisation, hidden bit: 0.5 = 0.1 x 2^0 -> e = bias
var C2 = N.fmt({ E: 4, F: 3, bias: 8, norm: "0.1f", special: 0 });
var c2 = N.fpEncode(D("0.5"), C2);
T.eq("custom 0.1f 0.5", [c2.e, c2.fbits.toString()], [8, "0"]);
// arithmetic
var ar = N.fpArith("1.5", "+", "0.375", S);
T.eq("1.5 + 0.375", [ar.R.hex, N.qStr(ar.R.stored)], ["0x3FF00000", "15/8"]);
T.eq("0.1 + 0.2 single", N.fpArith("0.1", "+", "0.2", S).R.hex, "0x3E99999A");
T.eq("6.5 * -0.75", N.qStr(N.fpArith("6.5", "*", "-0.75", S).R.stored), "-39/8");
