import{c as n,l as t}from"./index-B3EHmQl8.js";/**
 * @license lucide-react v0.513.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const i=[["path",{d:"m17 2 4 4-4 4",key:"nntrym"}],["path",{d:"M3 11v-1a4 4 0 0 1 4-4h14",key:"84bu3i"}],["path",{d:"m7 22-4-4 4-4",key:"1wqhfi"}],["path",{d:"M21 13v1a4 4 0 0 1-4 4H3",key:"1rx37r"}]],p=n("repeat",i),s={week:(e={})=>t.get("/admin/timetables",{params:e}),create:e=>t.post("/admin/timetables",e),update:(e,a)=>t.put(`/admin/timetables/${e}`,a),remove:e=>t.delete(`/admin/timetables/${e}`),duplicateWeek:e=>t.post("/admin/timetables/duplicate-week",e),teacher:(e={})=>t.get("/enseignant/emploi-du-temps",{params:e}),student:(e={})=>t.get("/eleve/emploi-du-temps",{params:e}),parent:(e={})=>t.get("/parent/emploi-du-temps",{params:e}),studentMonthly:(e={})=>t.get("/eleve/monthly-plans",{params:e}),teacherMonthly:(e={})=>t.get("/enseignant/monthly-plans",{params:e})};export{p as R,s as T};
