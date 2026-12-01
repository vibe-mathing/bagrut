// The inputs are arbitrary points in the Euclidean plane. These are the
// formulas used by the construction tool, with exact rational arithmetic.
const interpolate = 'private noncomputable def linePoint (b c : Pt) (t : ℝ) : Pt := (b.1+t*(c.1-b.1), b.2+t*(c.2-b.2))';
const certificates = {
  cons_perp: `open ExamPlane
${interpolate}
private noncomputable def foot (a b c : Pt) := linePoint b c (dot b a b c / sqd b c)
theorem examGoal (a b c : Pt) (hn : sqd b c ≠ 0) (ha : a ≠ foot a b c) (hb : b ≠ c) :
    perpendicular a (foot a b c) b c := by
  refine ⟨ha, hb, ?_⟩
  unfold foot linePoint dot sqd
  unfold sqd at hn
  dsimp
  field_simp [hn] <;> ring`,
  cons_parallel: `open ExamPlane
private noncomputable def endpoint (a b c : Pt) (t : ℝ) : Pt := (a.1+t*(c.1-b.1), a.2+t*(c.2-b.2))
theorem examGoal (a b c : Pt) (h : turn b c a ≠ 0) :
    let x := endpoint a b c (-(7/20))
    let y := endpoint a b c (7/20)
    (y.1-x.1)*(c.2-b.2) - (y.2-x.2)*(c.1-b.1) = 0 ∧
      turn b c x ≠ 0 ∧ turn b c y ≠ 0 ∧ x ≠ y := by
  dsimp [endpoint]
  unfold turn at *
  refine ⟨by ring, ?_, ?_, ?_⟩
  · convert h using 1 <;> ring
  · convert h using 1 <;> ring
  · intro eq
    have hx := congrArg Prod.fst eq
    have hy := congrArg Prod.snd eq
    dsimp at hx hy
    have h1 : b.1 = c.1 := by linarith only [hx]
    have h2 : b.2 = c.2 := by linarith only [hy]
    apply h
    rw [h1, h2]
    ring`,
  cons_bisector: `open ExamPlane
${interpolate}
private noncomputable def bisectorFoot (a b c : Pt) := linePoint b c (len a b / (len a b + len a c))
theorem examGoal (a b c : Pt) (hb : 0 < len a b) (hc : 0 < len a c)
    (hd : 0 < len a (bisectorFoot a b c)) :
    cosine b a (bisectorFoot a b c) = cosine (bisectorFoot a b c) a c := by
  let d := bisectorFoot a b c
  change cosine b a d = cosine d a c
  have hb' : 0 < len b a := by rwa [lenSymmetry b a]
  have hc' : 0 < len c a := by rwa [lenSymmetry c a]
  have hd' : 0 < len d a := by rw [lenSymmetry d a]; exact hd
  rw [cosineDot b a d hb' hd', cosineDot d a c hd' hc',
      lenSymmetry b a, lenSymmetry d a, lenSymmetry c a]
  have balanced : dot a b a d * len a c = dot a d a c * len a b := by
    have hsum := (add_pos hb hc).ne'
    have ub := lenSq a b
    have uc := lenSq a c
    unfold sqd at ub uc
    dsimp [d,bisectorFoot,linePoint,dot]
    field_simp [hsum]
    have squares : (len a c)^2 * ((a.1-b.1)^2+(a.2-b.2)^2) =
                   (len a b)^2 * ((a.1-c.1)^2+(a.2-c.2)^2) := by
      rw [← ub, ← uc, mul_comm]
    calc
      _ = (len a c)^2 * ((a.1-b.1)^2+(a.2-b.2)^2) +
          len a b * len a c * ((b.1-a.1)*(c.1-a.1)+(b.2-a.2)*(c.2-a.2)) := by ring
      _ = _ := by rw [squares]; ring
  apply (div_eq_div_iff (mul_ne_zero hb.ne' hd.ne') (mul_ne_zero hd.ne' hc.ne')).2
  calc
    _ = (dot a b a d * len a c) * len a d := by ring
    _ = _ := by rw [balanced]; ring`
};

export function constructionProof(geo,context,row,i,checked) {
  if (!context.schoolGeometry || !checked?.ok || !checked.cons || row.refs?.length ||
      !row.cons || row.cons.kind !== row.reason || !Object.hasOwn(certificates,row.reason)) return null;
  const {args:[a,b,c],news:[x,y]}=row.cons;
  const expected = row.reason==='cons_bisector' ? `∢${a}${b}${x}=∢${x}${b}${c}` :
    row.reason==='cons_perp' ? `${a}${x}⊥${b}${c}` : `${x}${y}∥${b}${c}`;
  const info=context.consInfo?.get(i);
  if (!info || info.error || info.claim!==expected) return null;
  const fact=geo.parseClaim(expected,context).claim;
  if (!fact || geo.claimKey(fact)!==geo.claimKey(checked.parsed.claim)) return null;
  return {core:false,source:certificates[row.reason]+'\n#print axioms examGoal'};
}
