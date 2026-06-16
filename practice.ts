// Write a type called Flatten<T>.

// It must accept an array T that could be nested infinitely deep.

// It must return a completely flat 1D array of the inferred types.
// Constraints: No any. You must use infer, the spread operator ..., and Recursion.

// Test Cases the compiler will run:
// type Test1 = Flatten<[1, 2, [3, 4], [[[5]]]]>; (Must evaluate to [1, 2, 3, 4, 5])
// type Test2 = Flatten<[string, [boolean], [[number]]]>; (Must evaluate to [string, boolean, number]

type Flatten<T extends unknown[]> = T extends [infer First,...infer Rest]
?First extends unknown []
    ?[...Flatten<First>,...Flatten<Rest>]
    :[First,...Flatten<Rest>]
  :[]
  
  type Test1 = Flatten<[1, 2, [3, 4], [[[5]]]]>;

  type Test2 = Flatten<[string, [boolean], [[number]]]>

  
