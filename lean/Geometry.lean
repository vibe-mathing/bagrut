import Mathlib.Analysis.Real.Sqrt
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.Ring
import Mathlib.Tactic.NormNum

-- A coordinate model of the Euclidean plane. The coordinates here are arbitrary
-- reals. Diagram coordinates never enter a metric equation.
namespace ExamPlane
abbrev Pt := ℝ × ℝ
def sqd (a b : Pt) : ℝ := (a.1-b.1)^2 + (a.2-b.2)^2
noncomputable def len (a b : Pt) : ℝ := Real.sqrt (sqd a b)
def dot (a b c d : Pt) : ℝ := (b.1-a.1)*(d.1-c.1) + (b.2-a.2)*(d.2-c.2)
def turn (a b c : Pt) : ℝ := (b.1-a.1)*(c.2-a.2) - (b.2-a.2)*(c.1-a.1)
def convex (a b c d : Pt) : Prop :=
  (0 < turn a b c ∧ 0 < turn b c d ∧ 0 < turn c d a ∧ 0 < turn d a b) ∨
  (turn a b c < 0 ∧ turn b c d < 0 ∧ turn c d a < 0 ∧ turn d a b < 0)
def kite (a b c d : Pt) : Prop := convex a b c d ∧ len a b = len a d ∧ len c b = len c d
def middle (m a b : Pt) : Prop := 2*m.1 = a.1+b.1 ∧ 2*m.2 = a.2+b.2
def perpendicular (a b c d : Pt) : Prop := a ≠ b ∧ c ≠ d ∧ dot a b c d = 0
def rightAt (a v b : Pt) : Prop := dot v a v b = 0
-- At tangency the line meets the closed disk only at its nearest point.
def tangentAt (p t o : Pt) : Prop := 0 < sqd p t ∧ o ≠ t ∧
  ∀ u : ℝ, sqd o t ≤ sqd o (t.1 + u*(p.1-t.1), t.2 + u*(p.2-t.2))
def between (a m b : Pt) : Prop :=
  ∃ t : ℝ, 0 ≤ t ∧ t ≤ 1 ∧ m.1 = a.1+t*(b.1-a.1) ∧ m.2 = a.2+t*(b.2-a.2)
def congruent (a b c d e f : Pt) : Prop :=
  len a b = len d e ∧ len b c = len e f ∧ len a c = len d f
def pg (a b c d : Pt) : Prop := convex a b c d ∧ a.1+c.1=b.1+d.1 ∧ a.2+c.2=b.2+d.2
def rect (a b c d : Pt) : Prop := pg a b c d ∧ rightAt a b c
noncomputable def area3 (a b c : Pt) : ℝ := |turn a b c|/2
noncomputable def area4 (a b c d : Pt) : ℝ := |turn a b c + turn a c d|/2
noncomputable def cosine (a v b : Pt) : ℝ :=
  (len a v ^ 2 + len b v ^ 2 - len a b ^ 2) / (2 * len a v * len b v)
noncomputable def sine (a v b : Pt) : ℝ := 2 * area3 a v b / (len a v * len b v)
noncomputable def tangent (a v b : Pt) : ℝ := sine a v b / cosine a v b

theorem lenSq (a b : Pt) : len a b ^ 2 = sqd a b :=
  Real.sq_sqrt (add_nonneg (sq_nonneg _) (sq_nonneg _))
theorem lenNonneg (a b : Pt) : 0 ≤ len a b := Real.sqrt_nonneg _
-- Relate the side-length encoding of a school angle to the Euclidean cosine
-- (the normalized dot product of its two rays).
theorem cosineDot (a v b : Pt) (ha : 0 < len a v) (hb : 0 < len b v) :
    cosine a v b = dot v a v b / (len a v * len b v) := by
  have polarization : len a v ^ 2 + len b v ^ 2 - len a b ^ 2 = 2 * dot v a v b := by
    simp only [lenSq, sqd, dot]
    ring
  unfold cosine
  rw [polarization]
  field_simp [ha.ne', hb.ne']
  <;> ring
theorem areaFirst (a b c : Pt) : area3 a b c = area3 b a c := by
  have h : turn a b c = -turn b a c := by unfold turn; ring
  simp only [area3,h,abs_neg]
theorem areaLast (a b c : Pt) : area3 a b c = area3 a c b := by
  have h : turn a b c = -turn a c b := by unfold turn; ring
  simp only [area3,h,abs_neg]
theorem lenSymmetry (a b : Pt) : len a b = len b a := by
  unfold len sqd
  congr 1
  ring
theorem cosFlip (a v b : Pt) : cosine a v b = cosine b v a := by
  unfold cosine
  rw [lenSymmetry a b]
  ring
theorem cosineOfSides (a v b d w e : Pt)
    (ha : len a v = len d w) (hb : len b v = len e w) (hc : len a b = len d e) :
    cosine a v b = cosine d w e := by
  unfold cosine
  rw [ha, hb, hc]
theorem perpReverse {a b c d : Pt} (h : perpendicular a b c d) : perpendicular b a c d := by
  obtain ⟨hab,hcd,h⟩ := h
  refine ⟨hab.symm,hcd,?_⟩
  unfold dot at *
  linarith only [h]
theorem perpSwap {a b c d : Pt} (h : perpendicular a b c d) : perpendicular c d a b := by
  obtain ⟨hab,hcd,h⟩ := h
  exact ⟨hcd,hab,by simpa only [dot,mul_comm] using h⟩
theorem pyth (a v b : Pt) (h : rightAt a v b) :
    len v a ^ 2 + len v b ^ 2 = len a b ^ 2 := by
  unfold rightAt dot at h
  simp only [lenSq, sqd]
  nlinarith only [h]
theorem pythBack (a v b : Pt) (h : len v a ^ 2 + len v b ^ 2 = len a b ^ 2) : rightAt a v b := by
  simp only [lenSq, sqd] at h
  unfold rightAt dot
  nlinarith only [h]
theorem equalFromSquares (a b c d : Pt) (h : len a b ^ 2 = len c d ^ 2) : len a b = len c d :=
  (sq_eq_sq₀ (Real.sqrt_nonneg _) (Real.sqrt_nonneg _)).mp h
theorem oppositeSides (a b c d : Pt) (h : pg a b c d) : len a b = len c d ∧ len b c = len d a := by
  obtain ⟨_,hx,hy⟩ := h
  have dx : d.1 = a.1+c.1-b.1 := by linarith
  have dy : d.2 = a.2+c.2-b.2 := by linarith
  constructor <;> apply equalFromSquares <;> simp only [lenSq,sqd,dx,dy] <;> ring
theorem heightArea (a b c h : Pt) (hon : turn b c h = 0) (hp : dot h a b c = 0) :
    area3 a b c = len b c * len h a / 2 := by
  have identity : (turn a b c - turn b c h)^2 + (dot h a b c)^2 = sqd b c * sqd h a := by
    unfold turn dot sqd
    ring
  rw [hon,hp,sub_zero,zero_pow (by decide),add_zero] at identity
  unfold area3
  congr 1
  apply (sq_eq_sq₀ (abs_nonneg _) (mul_nonneg (lenNonneg _ _) (lenNonneg _ _))).mp
  simpa only [sq_abs,mul_pow,lenSq] using identity
theorem rectArea (a b c d : Pt) (h : rect a b c d) : area4 a b c d = len a b * len b c := by
  obtain ⟨⟨_,hx,hy⟩,hr⟩ := h
  have dx : d.1 = a.1+c.1-b.1 := by linarith
  have dy : d.2 = a.2+c.2-b.2 := by linarith
  have same : turn a c d = turn a b c := by unfold turn; rw [dx,dy]; ring
  have base : dot b a b c = 0 := hr
  have area := heightArea a b c b (by unfold turn; ring) base
  unfold area3 at area
  unfold area4
  rw [same,← two_mul,abs_mul,abs_of_pos (by norm_num : (0:ℝ)<2)]
  rw [lenSymmetry b a] at area
  linarith only [area]
theorem midpointSides (m a b : Pt) (h : middle m a b) : len a m = len m b := by
  apply equalFromSquares
  simp only [lenSq, sqd]
  obtain ⟨hx, hy⟩ := h
  have x : a.1-m.1 = m.1-b.1 := by linarith only [hx]
  have y : a.2-m.2 = m.2-b.2 := by linarith only [hy]
  rw [x,y]
theorem segmentAdd (a m b : Pt) (h : between a m b) : len a m + len m b = len a b := by
  obtain ⟨t,ht,h1,hx,hy⟩ := h
  have left : len a m = t * len a b := by
    apply (sq_eq_sq₀ (lenNonneg a m) (mul_nonneg ht (lenNonneg a b))).mp
    rw [mul_pow,lenSq,lenSq]
    unfold sqd
    rw [hx,hy]
    ring
  have right : len m b = (1-t) * len a b := by
    apply (sq_eq_sq₀ (lenNonneg m b) (mul_nonneg (sub_nonneg.mpr h1) (lenNonneg a b))).mp
    rw [mul_pow,lenSq,lenSq]
    unfold sqd
    rw [hx,hy]
    ring
  rw [left,right]
  ring
theorem rightReverse {a v b : Pt} (h : rightAt a v b) : rightAt b v a := by
  simpa only [rightAt,dot,mul_comm] using h
theorem sineFlip (a v b : Pt) : sine a v b = sine b v a := by
  simp only [sine,areaFirst,areaLast,mul_comm]
theorem tanFlip (a v b : Pt) : tangent a v b = tangent b v a := by
  simp only [tangent,sineFlip,cosFlip]
theorem areaSine (a v b : Pt) (ha : 0 < len a v) (hb : 0 < len b v) :
    area3 a v b = len a v * len b v * sine a v b / 2 := by
  unfold sine
  field_simp [ha.ne',hb.ne'] <;> ring
theorem areaTwoAngles (a v b : Pt) (ht : turn a v b ≠ 0)
    (hav : 0 < len a v) (hvb : 0 < len v b) (hab : 0 < len a b) :
    area3 a v b = len a b ^ 2 * sine v a b * sine a b v / (2 * sine a v b) := by
  have hS : area3 a v b ≠ 0 := by
    unfold area3
    exact div_ne_zero (abs_ne_zero.mpr ht) (by norm_num)
  have h1 : area3 v a b = area3 a v b := areaFirst v a b
  have h2 : area3 a b v = area3 a v b := areaLast a b v
  simp only [sine, h1, h2, lenSymmetry v a, lenSymmetry b v, lenSymmetry b a]
  field_simp [hS, hav.ne', hvb.ne', hab.ne'] <;> ring
theorem sineSumAtEnds (a v b : Pt) (hav : 0 < len a v) (hvb : 0 < len v b) (hab : 0 < len a b) :
    sine v a b * cosine a b v + cosine v a b * sine a b v = sine a v b := by
  have h1 : area3 v a b = area3 a v b := areaFirst v a b
  have h2 : area3 a b v = area3 a v b := areaLast a b v
  simp only [sine, cosine, h1, h2, lenSymmetry v a, lenSymmetry b v, lenSymmetry b a]
  field_simp [hav.ne', hvb.ne', hab.ne'] <;> ring
theorem rightRatios (r v o : Pt) (h : rightAt v r o) (ha : 0 < len r v) (hh : 0 < len o v) :
    sine r v o = len r o / len o v ∧ cosine r v o = len r v / len o v ∧
    tangent r v o = len r o / len r v := by
  have base := heightArea o r v r (by unfold turn; ring) (rightReverse h)
  have area : area3 r v o = len r v * len r o / 2 := by
    simpa only [areaFirst,areaLast,lenSymmetry] using base
  have sides := pyth v r o h
  rw [lenSymmetry v o] at sides
  have hs : sine r v o = len r o / len o v := by
    unfold sine
    rw [area]
    field_simp [ha.ne',hh.ne'] <;> ring
  have hc : cosine r v o = len r v / len o v := by
    unfold cosine
    field_simp [ha.ne',hh.ne'] <;> nlinarith only [sides]
  refine ⟨hs, hc, ?_⟩
  rw [tangent,hs,hc]
  field_simp [ha.ne',hh.ne'] <;> ring
theorem perpRight {v a b : Pt} (h : perpendicular v a v b) : rightAt a v b := h.2.2
theorem rightPerp {v a b : Pt} (h : rightAt a v b) (ha : v ≠ a) (hb : v ≠ b) : perpendicular v a v b :=
  ⟨ha,hb,h⟩
theorem radiusAtTangent (p t o : Pt) (h : tangentAt p t o) : rightAt o t p := by
  obtain ⟨hd,_,closest⟩ := h
  let a := sqd p t
  let d := dot t o t p
  have ha : 0 < a := hd
  have quad (u : ℝ) : 0 ≤ u^2*a-2*u*d := by
    have le := closest u
    dsimp [a,d,sqd,dot] at *
    nlinarith only [le]
  have step := quad (d/a)
  have expand : (d/a)^2*a-2*(d/a)*d = -(d^2)/a := by
    field_simp [ha.ne']
    <;> ring
  rw [expand] at step
  have neg : 0 ≤ -(d^2) := by
    simpa only [div_mul_cancel₀ _ ha.ne'] using (mul_nonneg step ha.le)
  change d = 0
  nlinarith only [neg,sq_nonneg d]
theorem isoAltitude (o m a b : Pt) (hm : len m a = len m b)
    (he : len o a = len o b) (hom : o ≠ m) (hab : a ≠ b) : perpendicular o m a b := by
  refine ⟨hom, hab, ?_⟩
  have he2 := congrArg (fun x : ℝ => x^2) he
  change len o a ^ 2 = len o b ^ 2 at he2
  simp only [lenSq, sqd] at he2
  have hm2 := congrArg (fun x : ℝ => x^2) hm
  change len m a ^ 2 = len m b ^ 2 at hm2
  simp only [lenSq, sqd] at hm2
  unfold dot
  nlinarith only [he2, hm2]
theorem tangents (p o a b : Pt) (ha : rightAt o a p) (hb : rightAt o b p)
    (hr : len o a = len o b) : len p a = len p b := by
  apply equalFromSquares
  have xa := pyth o a p ha
  have xb := pyth o b p hb
  rw [lenSymmetry a o, lenSymmetry a p] at xa
  rw [lenSymmetry b o, lenSymmetry b p] at xb
  rw [hr] at xa
  linarith only [xa,xb]
theorem baseCos (o a b : Pt) (h : len o a = len o b) : cosine o a b = cosine o b a := by
  unfold cosine
  rw [lenSymmetry b a, h]
theorem cosineLaw (a v b : Pt) (ha : 0 < len a v) (hb : 0 < len b v) :
    len a b ^ 2 = len a v ^ 2 + len b v ^ 2 - 2 * len a v * len b v * cosine a v b := by
  unfold cosine
  have hn : 2 * len a v * len b v ≠ 0 := mul_ne_zero (mul_ne_zero two_ne_zero ha.ne') hb.ne'
  field_simp
  <;> ring
theorem equilateralCos (o a b : Pt) (h : len o a = len o b)
    (hb : len o a = len a b) (hp : 0 < len o a) : cosine a o b = 1/2 := by
  unfold cosine
  rw [lenSymmetry a o, lenSymmetry b o, ← h, ← hb]
  apply (div_eq_iff (mul_ne_zero (mul_ne_zero two_ne_zero hp.ne') hp.ne')).2
  ring
theorem oppositeFromSAS (a v b d w e : Pt) (ha : 0 < len a v) (hb : 0 < len b v)
    (sa : len a v = len d w) (sb : len b v = len e w) (angle : cosine a v b = cosine d w e) :
    len a b = len d e := by
  have first := cosineLaw a v b ha hb
  have second := cosineLaw d w e (sa ▸ ha) (sb ▸ hb)
  rw [sa,sb,angle] at first
  exact (sq_eq_sq₀ (lenNonneg a b) (lenNonneg d e)).mp (first.trans second.symm)
theorem zeroFromIndependent (u v s t x y : ℝ) (det : u*t-v*s ≠ 0)
    (hu : x*u+y*v=0) (hs : x*s+y*t=0) : x=0 ∧ y=0 := by
  have hx : x*(u*t-v*s)=0 := calc
    _ = (x*u+y*v)*t-(x*s+y*t)*v := by ring
    _ = 0 := by rw [hu,hs]; ring
  have hy : y*(u*t-v*s)=0 := calc
    _ = (x*s+y*t)*u-(x*u+y*v)*s := by ring
    _ = 0 := by rw [hu,hs]; ring
  exact ⟨(mul_eq_zero.mp hx).resolve_right det, (mul_eq_zero.mp hy).resolve_right det⟩

theorem centerUnique (a b c o m : Pt) (det : turn a b c ≠ 0)
    (ob : len o a = len o b) (oc : len o a = len o c)
    (mb : len m a = len m b) (mc : len m a = len m c) : o = m := by
  have sq {p q z : Pt} (h : len z p = len z q) : sqd z p = sqd z q := by
    rw [← lenSq, ← lenSq, h]
  have e := sq ob
  have f := sq oc
  have g := sq mb
  have k := sq mc
  unfold sqd at e f g k
  have h := zeroFromIndependent (b.1-a.1) (b.2-a.2) (c.1-a.1) (c.2-a.2)
    (o.1-m.1) (o.2-m.2) (by simpa only [turn,mul_comm] using det)
    (by nlinarith only [e,g]) (by nlinarith only [f,k])
  exact Prod.ext (sub_eq_zero.mp h.1) (sub_eq_zero.mp h.2)

theorem rightDiameter (a v b o : Pt) (det : turn a v b ≠ 0) (hr : rightAt a v b)
    (hv : len o a = len o v) (hb : len o a = len o b) : len a b = 2*len o a := by
  let m : Pt := ((a.1+b.1)/2, (a.2+b.2)/2)
  unfold rightAt dot at hr
  have hm : o = m := centerUnique a v b o m det hv hb
    (by apply equalFromSquares; simp only [lenSq,sqd,m]; nlinarith only [hr])
    (by apply equalFromSquares; simp only [lenSq,sqd,m]; ring)
  rw [hm]
  apply (sq_eq_sq₀ (lenNonneg _ _) (mul_nonneg (by norm_num) (lenNonneg _ _))).mp
  simp only [mul_pow,lenSq,sqd,m]
  ring

theorem uniqueCircumcircle (a b c : Pt) (det : turn a b c ≠ 0) :
    ∃! o : Pt, len o a = len o b ∧ len o a = len o c := by
  let u := b.1-a.1
  let v := b.2-a.2
  let s := c.1-a.1
  let t := c.2-a.2
  let B := b.1^2+b.2^2-a.1^2-a.2^2
  let C := c.1^2+c.2^2-a.1^2-a.2^2
  have hd : u*t-v*s ≠ 0 := by simpa only [u,v,s,t,turn,mul_comm] using det
  let o : Pt := ((B*t-C*v)/(2*(u*t-v*s)),(u*C-s*B)/(2*(u*t-v*s)))
  have denom : 2*(u*t-v*s) ≠ 0 := mul_ne_zero (by norm_num) hd
  have q₁ : 2*o.1*u + 2*o.2*v = B := calc
    _ = (2*(B*t-C*v)*u+2*(u*C-s*B)*v)/(2*(u*t-v*s)) := by dsimp only [o]; ring
    _ = B := (div_eq_iff denom).2 (by ring)
  have q₂ : 2*o.1*s + 2*o.2*t = C := calc
    _ = (2*(B*t-C*v)*s+2*(u*C-s*B)*t)/(2*(u*t-v*s)) := by dsimp only [o]; ring
    _ = C := (div_eq_iff denom).2 (by ring)
  dsimp only [u,v,s,t,B,C] at q₁ q₂
  have h : len o a = len o b ∧ len o a = len o c := by
    constructor <;> apply equalFromSquares <;> simp only [lenSq,sqd] <;> nlinarith only [q₁,q₂]
  exact ⟨o,h, fun y hy => centerUnique a b c y o det hy.1 hy.2 h.1 h.2⟩

end ExamPlane
open ExamPlane
set_option linter.unusedTactic false
set_option linter.unreachableTactic false
set_option linter.unusedVariables false
