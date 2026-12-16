// Relational engine: RA, SQL (NULL logic, grouping, subqueries), calculus, cascades.
var DB = require("./load.js"), R = DB.eng.rel, T = global.__T;
var db = R.parseDB([
  "Student(sid, name, dept, age)",
  "1 | Ann | CS | 20", "2 | Bob | EE | 22", "3 | Cid | CS | 21", "4 | Dee | ME | NULL",
  "",
  "Course(cid, title, dept)",
  "C1 | DB | CS", "C2 | OS | CS", "C3 | Circuits | EE",
  "",
  "Enroll(sid, cid, grade)",
  "1 | C1 | 9", "1 | C2 | 8", "2 | C3 | 7", "3 | C1 | NULL", "1 | C3 | 6"
].join("\n"));
var t = db.tables;
function ra(q) { return R.ra(q, t).result; }
function sql(q) { var r = R.sql(q, t); var x = r[r.length - 1]; if (x.kind === "error") return "ERR " + x.msg; return x.result.rows; }
T.eq("parse tables", db.order, ["Student", "Course", "Enroll"]);
T.eq("parse null", t.Student.rows[3][3], null);
T.eq("RA select", ra("π[name](σ[dept = 'CS'](Student))").rows, [["Ann"], ["Cid"]]);
T.eq("RA project dedupe", ra("π[dept](Student)").rows.length, 3);
T.eq("RA natural join count", ra("Student ⋈ Enroll").rows.length, 5);
T.eq("RA cross count", ra("Student × Course").rows.length, 12);
T.eq("RA division", ra("π[sid, cid](Enroll) ÷ π[cid](σ[dept = 'CS'](Course))").rows, [[1]]);
T.eq("RA ascii division", ra("project[sid, cid](Enroll) divide project[cid](select[dept='CS'](Course))").rows, [[1]]);
T.eq("RA minus", ra("π[sid](Student) − π[sid](Enroll)").rows, [[4]]);
T.eq("RA union", ra("π[sid](σ[dept='CS'](Student)) ∪ π[sid](σ[grade > 7](Enroll))").rows.length, 2);
T.eq("RA theta join", ra("Student ⋈[Student.sid = Enroll.sid and grade >= 8] Enroll").rows.length, 2);
T.eq("RA left outer", ra("π[sid, name](Student) ⟕ π[sid, cid](Enroll)").rows.length, 6);
T.eq("RA rename self join (max age; NULL survives)", ra("π[age](Student) − π[S1.age](ρ[S1](Student) ⋈[S1.age < S2.age] ρ[S2](Student))").rows, [[22], [null]]);
T.eq("RA assignment", ra("CS ← σ[dept='CS'](Student)\nπ[name](CS)").rows.length, 2);
T.eq("RA semijoin", ra("Student ⋉ Enroll").rows.length, 3);
T.eq("RA antijoin", ra("Student ▷ Enroll").rows, [[4, "Dee", "ME", null]]);
T.eq("RA gamma", ra("γ[dept; count(*) as n](Student)").rows, [["CS", 2], ["EE", 1], ["ME", 1]]);
// SQL
T.eq("SQL basic", sql("SELECT name FROM Student WHERE dept = 'CS' ORDER BY name DESC"), [["Cid"], ["Ann"]]);
T.eq("SQL null comparison", sql("SELECT COUNT(*) FROM Student WHERE age > 20 OR age <= 20"), [[3]]);
T.eq("SQL count col vs star", sql("SELECT COUNT(*), COUNT(age), COUNT(DISTINCT dept) FROM Student"), [[4, 3, 3]]);
T.eq("SQL avg skips null", sql("SELECT AVG(grade), SUM(grade) FROM Enroll"), [[7.5, 30]]);
T.eq("SQL group having", sql("SELECT sid, COUNT(*) AS n FROM Enroll GROUP BY sid HAVING COUNT(*) >= 2"), [[1, 3]]);
T.eq("SQL empty agg", sql("SELECT COUNT(*), MAX(grade) FROM Enroll WHERE grade > 100"), [[0, null]]);
T.eq("SQL group by empty input", sql("SELECT sid, COUNT(*) FROM Enroll WHERE grade > 100 GROUP BY sid"), []);
T.eq("SQL not in with null", sql("SELECT sid FROM Student WHERE age NOT IN (SELECT grade FROM Enroll)"), []);
T.eq("SQL not exists division", sql("SELECT s.sid FROM Student s WHERE NOT EXISTS (SELECT c.cid FROM Course c WHERE c.dept = 'CS' AND NOT EXISTS (SELECT * FROM Enroll e WHERE e.sid = s.sid AND e.cid = c.cid))"), [[1]]);
T.eq("SQL > ALL empty", sql("SELECT COUNT(*) FROM Student WHERE age > ALL (SELECT grade FROM Enroll WHERE grade > 100)"), [[4]]);
T.eq("SQL > ANY empty", sql("SELECT COUNT(*) FROM Student WHERE age > ANY (SELECT grade FROM Enroll WHERE grade > 100)"), [[0]]);
T.eq("SQL > ALL with null", sql("SELECT COUNT(*) FROM Student WHERE age > ALL (SELECT grade FROM Enroll)"), [[0]]);
T.eq("SQL correlated scalar", sql("SELECT name FROM Student s WHERE age = (SELECT MAX(age) FROM Student t WHERE t.dept = s.dept) ORDER BY name"), [["Bob"], ["Cid"]]);
T.eq("SQL left join nulls", sql("SELECT s.sid, e.cid FROM Student s LEFT JOIN Enroll e ON s.sid = e.sid WHERE e.cid IS NULL"), [[4, null]]);
T.eq("SQL natural join", sql("SELECT COUNT(*) FROM Student NATURAL JOIN Enroll"), [[5]]);
T.eq("SQL union all / union", sql("SELECT dept FROM Student UNION ALL SELECT dept FROM Course").length + ":" + sql("SELECT dept FROM Student UNION SELECT dept FROM Course").length, "7:3");
T.eq("SQL intersect all", sql("SELECT dept FROM Student INTERSECT ALL SELECT dept FROM Course ORDER BY dept"), [["CS"], ["CS"], ["EE"]]);
T.eq("SQL except all", sql("SELECT dept FROM Student EXCEPT ALL SELECT dept FROM Course"), [["ME"]]);
T.eq("SQL distinct nulls", sql("SELECT DISTINCT grade FROM Enroll WHERE sid = 3 OR sid = 3"), [[null]]);
T.eq("SQL group null together", sql("SELECT age, COUNT(*) FROM Student GROUP BY age ORDER BY age").length, 4);
T.eq("SQL with cte", sql("WITH cs(sid) AS (SELECT sid FROM Student WHERE dept = 'CS') SELECT COUNT(*) FROM Enroll WHERE sid IN (SELECT sid FROM cs)"), [[4]]);
T.eq("SQL between like", sql("SELECT name FROM Student WHERE age BETWEEN 20 AND 21 AND name LIKE '_n%'"), [["Ann"]]);
T.eq("SQL group col error", typeof sql("SELECT name, COUNT(*) FROM Student GROUP BY dept"), "string");
T.eq("SQL order nulls first", sql("SELECT sid FROM Student ORDER BY age")[0], [4]);
T.eq("SQL case", sql("SELECT SUM(CASE WHEN grade >= 8 THEN 1 ELSE 0 END) FROM Enroll"), [[2]]);
T.eq("SQL update set semantics", (function () { var r = R.sql("UPDATE Student SET age = age + 1 WHERE age < (SELECT AVG(age) FROM Student); SELECT age FROM Student ORDER BY sid", t); return r[1].result.rows; })(), [[21], [22], [21], [null]]);
T.eq("SQL tables untouched", t.Student.rows[0][3], 20);
T.eq("SQL delete", (function () { var r = R.sql("DELETE FROM Enroll WHERE grade IS NULL; SELECT COUNT(*) FROM Enroll", t); return r[1].result.rows; })(), [[4]]);
T.eq("SQL view", (function () { var r = R.sql("CREATE VIEW cs AS SELECT * FROM Student WHERE dept = 'CS'; SELECT COUNT(*) FROM cs", t); return r[1].result.rows; })(), [[2]]);
T.eq("SQL nth highest", sql("SELECT DISTINCT e1.grade FROM Enroll e1 WHERE 1 = (SELECT COUNT(DISTINCT e2.grade) FROM Enroll e2 WHERE e2.grade > e1.grade)"), [[8]]);
T.eq("SQL full outer", sql("SELECT COUNT(*) FROM Student FULL OUTER JOIN Course ON Student.dept = Course.dept"), [[6]]);
T.eq("SQL having without group", sql("SELECT COUNT(*) FROM Enroll HAVING COUNT(*) > 10"), []);
// Calculus
function calc(q) { return R.calc(q, t); }
T.eq("TRC select", calc("{ t.name | Student(t) ∧ t.dept = 'CS' }").result.rows, [["Ann"], ["Cid"]]);
T.eq("TRC exists", calc("{ t.name | Student(t) and exists e (Enroll(e) and e.sid = t.sid and e.grade > 7) }").result.rows, [["Ann"]]);
T.eq("TRC forall (division)", calc("{ s.sid | Student(s) ∧ ∀ c (Course(c) ∧ c.dept = 'CS' ⇒ ∃ e ∈ Enroll (e.sid = s.sid ∧ e.cid = c.cid)) }").result.rows, [[1]]);
T.eq("TRC unsafe", calc("{ t | ¬ Student(t) }").unsafe, ["t"]);
T.eq("DRC", calc("{ <n> | ∃ i, d, a (Student(i, n, d, a) ∧ d = 'CS') }").result.rows, [["Ann"], ["Cid"]]);
T.eq("DRC join", calc("{ <n, c> | ∃ i, d, a, g (Student(i, n, d, a) ∧ Enroll(i, c, g) ∧ g >= 8) }").result.rows, [["Ann", "C1"], ["Ann", "C2"]]);
// cascade
var c = R.parseDB("Emp(eid, mgr)\n1 | NULL\n2 | 1\n3 | 1\n4 | 2\n5 | 4\n\nProj(pid, eid)\nP1 | 4\nP2 | 3\n---\nfk Emp(mgr) -> Emp(eid) on delete cascade\nfk Proj(eid) -> Emp(eid) on delete set null");
var cr = R.cascade(c.tables, R.parseFks(c.rest.split("\n")), "Emp: eid = 2");
T.eq("cascade deletions", cr.deleted, 3);
T.eq("cascade set null", cr.tables.Proj.rows, [["P1", null], ["P2", 3]]);
var c2 = R.parseDB("Emp(eid, mgr)\n1 | NULL\n2 | 1\n---\nfk Emp(mgr) -> Emp(eid)");
T.eq("restrict rejects", !!R.cascade(c2.tables, R.parseFks(c2.rest.split("\n")), "Emp: eid = 1").rejected, true);
var cq = R.parseDB("Emp(id, name, mgr, salary)\n1 | Ana | NULL | 90\n2 | Bala | 1 | 75\n3 | Cy | 2 | 40\n4 | Dev | 2 | 50").tables;
var cr = R.cascade(cq, R.parseFks(["fk Emp(mgr) -> Emp(id) on delete set null"]), "Emp: salary >= 70");
T.eq("no SET NULL logged for a row the statement deletes", cr.steps.map(function (s) { return s.act + " " + s.row[1]; }), ["delete Ana", "delete Bala", "setnull Cy", "setnull Dev"]);
T.eq("set null survivors", cr.tables.Emp.rows, [[3, "Cy", null, 40], [4, "Dev", null, 50]]);
T.eq("unicode comparison signs", sql("SELECT name FROM Student WHERE age ≥ 21 AND dept ≠ 'ME'"), [["Bob"], ["Cid"]]);
var t0 = Date.now();
var drc = calc("{ <n> | ∃ s, d, a, c, g, ti, dd (Student(s, n, d, a) ∧ Enroll(s, c, g) ∧ Course(c, ti, dd) ∧ dd = 'EE') }");
T.eq("DRC three atoms under one exists", drc.result.rows, [["Bob"], ["Ann"]].sort());
T.eq("DRC multi-atom is fast", Date.now() - t0 < 2000, true);
var two = R.sql("UPDATE Student SET age = 30 WHERE sid = 1; UPDATE Student SET age = 40 WHERE sid = 1", t);
T.eq("each DML result is a snapshot", [two[0].table.rows[0][3], two[1].table.rows[0][3]], [30, 40]);
