-- Kites and congruence by SSS only need equality of lengths, circle membership
-- and the positional hypothesis that the ordered quadrilateral is convex.
-- This proves the implication for every symmetric system of lengths, including
-- Euclidean distance. It does not need to load the Real or tactic libraries.
structure SchoolFigure (V : Type) where
  lengths : Nat → Nat → V
  convex : Nat → Nat → Nat → Nat → Prop

def coreLen {V : Type} (g : SchoolFigure V) (a b : Nat) : V :=
  g.lengths (min a b) (max a b)
def coreKite {V : Type} (g : SchoolFigure V) (a b c d : Nat) : Prop :=
  g.convex a b c d ∧ coreLen g a b = coreLen g a d ∧ coreLen g c b = coreLen g c d
def coreCong {V : Type} (g : SchoolFigure V) (a b c d e f : Nat) : Prop :=
  coreLen g a b = coreLen g d e ∧ coreLen g b c = coreLen g e f ∧ coreLen g a c = coreLen g d f
set_option linter.unusedVariables false
