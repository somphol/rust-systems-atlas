/* ==========================================================================
   Rust Systems Atlas — script.js
   No build step, no dependencies. Fetches ./curriculum.json and falls back to
   the built-in copy below when the file is unavailable (e.g. file:// or a
   first paint before the fetch resolves).
   ========================================================================== */

/*__FALLBACK_START__*/
const FALLBACK_CURRICULUM = {
  "meta": {
    "title": "Rust Systems Atlas",
    "subtitle": "Ownership, aliasing, and concurrency for programmers who already know memory, graded from beginner to advanced.",
    "version": "1.2.0",
    "updated": "2026-11-28",
    "stages": [
      {
        "stage": 1,
        "title": "Values, Moves & Slices",
        "track": "Foundations",
        "blurb": "What a value is, where its bytes live, and what assignment actually does.",
        "level": "Beginner"
      },
      {
        "stage": 2,
        "title": "Borrowing & Aliasing",
        "track": "Foundations",
        "blurb": "One writer or many readers: the rule that replaces the C++ footgun.",
        "level": "Beginner"
      },
      {
        "stage": 3,
        "title": "Enums, Matching & Result",
        "track": "Type system",
        "blurb": "Absence and failure as types, not sentinel values.",
        "level": "Intermediate"
      },
      {
        "stage": 4,
        "title": "Traits & Generics",
        "track": "Type system",
        "blurb": "Static dispatch, object safety, and pipelines that compile to a loop.",
        "level": "Intermediate"
      },
      {
        "stage": 5,
        "title": "Smart Pointers & Interior Mutability",
        "track": "Runtime",
        "blurb": "Heap indirection and the legal ways to mutate through shared references.",
        "level": "Advanced"
      },
      {
        "stage": 6,
        "title": "Lifetimes & Concurrency",
        "track": "Runtime",
        "blurb": "Naming borrows, and moving data across threads without a data race.",
        "level": "Advanced"
      }
    ],
    "tracks": [
      "Foundations",
      "Type system",
      "Runtime"
    ]
  },
  "lessons": [
    {
      "stage": 1,
      "stage_title": "Values, Moves & Slices",
      "track": "Foundations",
      "id": "stack-head-heap-bytes",
      "title": "Stack Heads, Heap Bytes",
      "duration_minutes": 10,
      "mental_model": "A String or a Vec is a fixed-size header — pointer, length, capacity — stored inline where the value lives. Its bytes live on the heap. Moving the value copies the header and hands over the buffer; no copy constructor runs and no destructor runs twice.",
      "broken_code": "fn main() {\n    let host = String::from(\"atlas.local\");\n    let alias = host;          // header moves; the buffer does not\n    println!(\"{host} {alias}\"); // still valid in C++, gone here\n}",
      "compiler_error": "error[E0382]: borrow of moved value: `host`\n --> src/main.rs:4:15\n  |\n2 |     let host = String::from(\"atlas.local\");\n  |         ---- move occurs because `host` has type `String`,\n  |              which does not implement the `Copy` trait\n3 |     let alias = host;\n  |                 ---- value moved here\n4 |     println!(\"{host} {alias}\");\n  |               ^^^^ value borrowed here after move\n  |\n  = note: this error originates in the macro `println` (in Nightly builds, run with -Z macro-backtrace for more info)",
      "why_it_fails": "Assignment is a memcpy of the header plus a transfer of ownership. The compiler invalidates the old binding so the heap buffer has exactly one owner, which guarantees it is freed exactly once.",
      "fixed_code": "fn main() {\n    let host = String::from(\"atlas.local\");\n    let alias = host.clone(); // explicit deep copy\n    println!(\"{host} / {alias}\");\n}",
      "drill_prompt": "Write fn describe(host: String) -> usize that returns the byte length, then call it twice on the same value. Fix it by changing the signature — not the call sites — so no clone is needed.",
      "drill_hint": "Take &str instead of String. &String coerces at the call site, and a string literal already fits.",
      "level": "Beginner"
    },
    {
      "stage": 1,
      "stage_title": "Values, Moves & Slices",
      "track": "Foundations",
      "id": "copy-is-a-memcpy",
      "title": "Copy Is a memcpy, Not a Clone",
      "duration_minutes": 12,
      "mental_model": "Copy is bitwise duplication with no destructor. A type can be Copy only when every field is Copy. String owns a heap buffer and implements Drop, so duplicating its bits would free the same allocation twice.",
      "broken_code": "#[derive(Copy, Clone)]\nstruct Config {\n    name: String,\n}\n\nfn main() {\n    let config = Config { name: String::from(\"edge\") };\n    let snapshot = config;\n    println!(\"{}\", snapshot.name);\n}",
      "compiler_error": "error[E0204]: the trait `Copy` cannot be implemented for this type\n --> src/main.rs:1:11\n  |\n1 | #[derive(Copy, Clone)]\n  |           ^^^^\n2 | struct Config {\n3 |     name: String,\n  |     ---- this field does not implement `Copy`\n  |\n  = note: the `Copy` trait is only allowed on types whose fields are all `Copy`",
      "why_it_fails": "Copy says \"duplicate me with memcpy and keep both\". For an owning field that would create two owners of one allocation, so the compiler requires the field type to opt in as well. String never can.",
      "fixed_code": "#[derive(Clone)]\nstruct Config {\n    name: String,\n}\n\n#[derive(Copy, Clone)]\nstruct Point {\n    x: i32,\n    y: i32,\n}\n\nfn main() {\n    let config = Config { name: String::from(\"edge\") };\n    let snapshot = config.clone(); // explicit, allocates\n\n    let a = Point { x: 1, y: 2 };\n    let b = a; // Copy: bitwise, both remain usable\n\n    println!(\"{} {} {}\", snapshot.name, a.x, b.x);\n}",
      "drill_prompt": "Put Point { x: i32, y: i32 } and Payload { data: Vec<u8> } in one file. Make only Point Copy, then uncomment a Copy derive on Payload and read the error span.",
      "drill_hint": "Copy requires Clone as a supertrait. Keep #[derive(Copy, Clone)] on Point and only #[derive(Clone)] on Payload.",
      "level": "Beginner"
    },
    {
      "stage": 1,
      "stage_title": "Values, Moves & Slices",
      "track": "Foundations",
      "id": "str-is-a-view",
      "title": "&str Is a View, String Is a Buffer",
      "duration_minutes": 9,
      "mental_model": "String owns a growable UTF-8 buffer. &str is a borrowed fat pointer — address plus length — into bytes owned by someone else, including literals baked into the binary. One is storage; the other is a window.",
      "broken_code": "fn banner(text: String) -> String {\n    format!(\"== {text} ==\")\n}\n\nfn main() {\n    println!(\"{}\", banner(\"atlas\"));\n}",
      "compiler_error": "error[E0308]: mismatched types\n --> src/main.rs:6:28\n  |\n2 | fn banner(text: String) -> String {\n  |                ------ expected due to this parameter type\n...\n6 |     println!(\"{}\", banner(\"atlas\"));\n  |                            ^^^^^^^ expected `String`, found `&str`\n  |\n  = note: expected struct `String`\n             found reference `&'static str`\n  = help: try using a conversion method: `\"atlas\".to_string()`",
      "why_it_fails": "A literal has type &static str, not String. Demanding String at the boundary forces every caller to allocate just to be read, and excludes slices of a larger buffer.",
      "fixed_code": "fn banner(text: &str) -> String {\n    format!(\"== {text} ==\")\n}\n\nfn main() {\n    let owned = String::from(\"atlas\");\n    println!(\"{}\", banner(\"literal\"));\n    println!(\"{}\", banner(&owned)); // &String coerces to &str\n}",
      "drill_prompt": "Change fn shout(text: &String) to accept anything string-like, then call it with a String, a &str, and a string literal. No .to_string() at the call sites.",
      "drill_hint": "&str covers all three through deref coercion. If you want the generic form, use impl AsRef<str> and call text.as_ref().",
      "level": "Beginner"
    },
    {
      "stage": 1,
      "stage_title": "Values, Moves & Slices",
      "track": "Foundations",
      "id": "take-slices-return-vecs",
      "title": "Take Slices, Return Vecs",
      "duration_minutes": 11,
      "mental_model": "Vec<T> owns a heap buffer; &[T] is a borrowed window onto any contiguous run — a Vec, an array, or a sub-range. Parameters want the window, because it accepts all three. Return types usually want the owner.",
      "broken_code": "fn sum(values: &Vec<i32>) -> i32 {\n    values.iter().sum()\n}\n\nfn main() {\n    let readings = [3, 5, 8];\n    println!(\"{}\", sum(&readings));\n}",
      "compiler_error": "error[E0308]: mismatched types\n --> src/main.rs:7:25\n  |\n2 | fn sum(values: &Vec<i32>) -> i32 {\n  |                 --------- expected due to this parameter type\n...\n7 |     println!(\"{}\", sum(&readings));\n  |                         ^^^^^^^^^ expected `&Vec<i32>`, found `&[i32; 3]`\n  |\n  = note: expected reference `&Vec<i32>`\n             found reference `&[i32; 3]`",
      "why_it_fails": "&Vec<i32> names one concrete container. An array is not a Vec, so passing it would require building a Vec first — an allocation the callee does not need.",
      "fixed_code": "fn sum(values: &[i32]) -> i32 {\n    values.iter().sum()\n}\n\nfn main() {\n    let readings = [3, 5, 8];\n    let owned = vec![1, 2, 3];\n    println!(\"{} {}\", sum(&readings), sum(&owned));\n}",
      "drill_prompt": "Write fn middle(xs: &[u8]) -> &[u8] returning everything except the first and last byte. Call it with both a Vec<u8> and a [u8; 5].",
      "drill_hint": "Guard xs.len() < 2, then return &xs[1..xs.len() - 1]. Both &vec and &array coerce to &[u8] at the call site.",
      "level": "Beginner"
    },
    {
      "id": "immutability-and-shadowing",
      "stage": 1,
      "title": "Immutable by Default, Shadowing by Choice",
      "duration_minutes": 9,
      "mental_model": "Bindings are immutable unless declared mut. Shadowing creates a brand-new binding with the same name, which may even have a different type. C++ variables are mutable unless const; Rust flips the default and makes mutation visible.",
      "broken_code": "fn main() {\n    let score = 41;\n    score = 42;\n    println!(\"{score}\");\n}",
      "compiler_error": "error[E0384]: cannot assign twice to immutable variable `score`\n --> src/main.rs:3:5\n  |\n2 |     let score = 41;\n  |         ----- first assignment to `score`\n3 |     score = 42;\n  |     ^^^^^^^^^^ cannot assign twice to immutable variable\n  |\nhelp: consider making this binding mutable\n  |\n2 |     let mut score = 41;\n  |         +++",
      "why_it_fails": "The binding was never declared mutable, so the second assignment is rejected. C++ would allow it silently; Rust makes the capability explicit at the declaration.",
      "fixed_code": "fn main() {\n    let mut score = 41;\n    score += 1; // mut: the same binding may change\n\n    let score = score.to_string(); // shadowing: a new binding, new type\n    println!(\"{score} points\");\n}",
      "drill_prompt": "Declare an immutable value, try to change it, then fix it twice: once with mut and once by shadowing. Explain which version is allowed to change type.",
      "drill_hint": "let mut keeps one slot and permits assignment. A second let creates a new binding and can change the type; shadowing does not require mut.",
      "stage_title": "Values, Moves & Slices",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "id": "tuple-patterns",
      "stage": 1,
      "title": "A Tuple Pattern Must Match Its Arity",
      "duration_minutes": 10,
      "mental_model": "A tuple’s arity is part of its type. Destructuring must match the shape exactly or use .. to ignore the rest; there are no default values and no partial unpacking. C++ structured bindings have the same all-or-nothing rule.",
      "broken_code": "fn main() {\n    let point = (3, 4);\n    let (x, y, z) = point;\n    println!(\"{x} {y} {z}\");\n}",
      "compiler_error": "error[E0308]: mismatched types\n --> src/main.rs:3:10\n  |\n2 |     let point = (3, 4);\n  |                 ------ this expression has type `({integer}, {integer})`\n3 |     let (x, y, z) = point;\n  |          ^^^^^^^ expected a tuple with 3 elements, found one with 2 elements\n  |\n  = note: expected tuple `({integer}, {integer}, _)`\n             found tuple `({integer}, {integer})`",
      "why_it_fails": "The pattern asks for three elements but the tuple only has two. The compiler cannot invent a third value, so the destructuring is rejected.",
      "fixed_code": "fn main() {\n    let point = (3, 4);\n    let (x, y) = point;      // full match\n    let (first, ..) = point; // ignore the rest\n    println!(\"{x} {y} {first}\");\n}",
      "drill_prompt": "Destructure a 4-tuple into two pairs, then into only its first element with ... Finally index the same tuple and compare readability.",
      "drill_hint": "Nested patterns use nested parentheses: let ((a, b), (c, d)) = quad. Use let (first, ..) = quad to ignore the tail; tuple indexing is point.0.",
      "stage_title": "Values, Moves & Slices",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "id": "string-indexing",
      "stage": 1,
      "title": "Strings Are UTF-8, Not Arrays of Characters",
      "duration_minutes": 11,
      "mental_model": "A String is UTF-8 bytes, so an integer index cannot name a character in constant time. chars() decodes scalar values, as_bytes() exposes the encoding, and slicing by byte range must land on a character boundary.",
      "broken_code": "fn main() {\n    let name = String::from(\"atlas\");\n    let first = name[0];\n    println!(\"{first}\");\n}",
      "compiler_error": "error[E0277]: the type `String` cannot be indexed by `{integer}`\n --> src/main.rs:3:17\n  |\n3 |     let first = name[0];\n  |                 ^^^^^^^ `String` cannot be indexed by `{integer}`\n  |\n  = help: the trait `Index<{integer}>` is not implemented for `String`\n  = note: a string is a sequence of UTF-8 bytes, not a sequence of characters\nhelp: consider using `.chars().nth(index)` or `.as_bytes()[index]`",
      "why_it_fails": "Indexing assumes one element per byte. UTF-8 characters take one to four bytes, so an index can land inside a character; Rust removes the operation instead of returning a partial character.",
      "fixed_code": "fn main() {\n    let name = String::from(\"atlas\");\n    let first = name.chars().next().unwrap_or('?');\n    let first_byte = name.as_bytes()[0];\n    println!(\"{first} {first_byte}\");\n}",
      "drill_prompt": "Print the third character and the third byte of a string containing an emoji. Explain why the two values may not describe the same position.",
      "drill_hint": "chars().nth(2) decodes scalar values; as_bytes()[2] reads the encoding. Byte indexing is meaningful for byte protocols, not for text.",
      "stage_title": "Values, Moves & Slices",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "id": "array-length-is-typed",
      "stage": 1,
      "title": "An Array Length Lives in the Type",
      "duration_minutes": 10,
      "mental_model": "An array’s length is part of its type: [i32; 3] and [i32; 4] are different types. Slices, &[i32], erase the length, which is why public APIs usually take slices and let arrays coerce.",
      "broken_code": "fn main() {\n    let readings: [i32; 3] = [3, 5, 8, 13];\n    println!(\"{}\", readings.len());\n}",
      "compiler_error": "error[E0308]: mismatched types\n --> src/main.rs:2:30\n  |\n2 |     let readings: [i32; 3] = [3, 5, 8, 13];\n  |                              ^^^^^^^^^^^^^ expected an array with a fixed size of 3 elements,\n  |                                            found one with 4 elements\n  |\n  = note: expected array `[i32; 3]`\n             found array `[i32; 4]`",
      "why_it_fails": "The annotation promises three elements while the literal has four. C++ deduces the bound; Rust accepts inference too, but a contradictory annotation is a type error.",
      "fixed_code": "fn main() {\n    let readings = [3, 5, 8, 13]; // [i32; 4] is inferred\n    println!(\"{}\", readings.len());\n}",
      "drill_prompt": "Write a sum function with a const-generic length, then the slice version. Call both with arrays of different lengths and explain which API belongs in a library.",
      "drill_hint": "fn sum<const N: usize>(values: [i32; N]) -> i32 compiles a copy per length. fn sum(values: &[i32]) accepts arrays, Vecs, and sub-slices; prefer it at API boundaries.",
      "stage_title": "Values, Moves & Slices",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "id": "const-needs-compile-time-code",
      "stage": 1,
      "title": "const Values Need Compile-Time Code",
      "duration_minutes": 11,
      "mental_model": "A const is evaluated and inlined at compile time; a static is one runtime allocation with a fixed address. Calling an ordinary function in a const forces evaluation before main, which only const fn permits.",
      "broken_code": "fn default_capacity() -> usize {\n    16\n}\n\nconst CAPACITY: usize = default_capacity();\n\nfn main() {\n    let buffer: Vec<u8> = Vec::with_capacity(CAPACITY);\n    println!(\"{}\", buffer.capacity());\n}",
      "compiler_error": "error[E0015]: cannot call non-const fn `default_capacity` in constants\n --> src/main.rs:5:23\n  |\n5 | const CAPACITY: usize = default_capacity();\n  |                         ^^^^^^^^^^^^^^^^^^\n  |\n  = note: calls in constants are limited to constant functions, tuple structs and tuple variants\nhelp: consider making `default_capacity` a `const fn`\n  |\n1 | const fn default_capacity() -> usize {\n  | +++++",
      "why_it_fails": "The const has to exist before the program starts, but default_capacity is an ordinary function with a runtime calling convention. The compiler cannot execute it in the constant evaluator.",
      "fixed_code": "const fn default_capacity() -> usize {\n    16\n}\n\nconst CAPACITY: usize = default_capacity();\n\nfn main() {\n    let buffer: Vec<u8> = Vec::with_capacity(CAPACITY);\n    println!(\"{}\", buffer.capacity());\n}",
      "drill_prompt": "Write a const fn that doubles a size, use it in a const, then replace it with a normal fn and read E0015. Finally move the value into a let and explain what changed.",
      "drill_hint": "const fn may use loops, if, and other const operations. Runtime work belongs in a let, or in a static initializer that runs once, such as OnceLock.",
      "stage_title": "Values, Moves & Slices",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "id": "index-types-must-be-usize",
      "stage": 1,
      "title": "Indices Are usize, Not Any Integer",
      "duration_minutes": 9,
      "mental_model": "Slices are indexed by usize because a slice length is a usize. Other integer types never coerce implicitly, and that explicit conversion is where negatives and truncation get handled.",
      "broken_code": "fn main() {\n    let index: u32 = 1;\n    let values = [10, 20, 30];\n    println!(\"{}\", values[index]);\n}",
      "compiler_error": "error[E0277]: the type `[{integer}; 3]` cannot be indexed by `u32`\n --> src/main.rs:4:20\n  |\n4 |     println!(\"{}\", values[index]);\n  |                    ^^^^^^^^^^^^^ slice indices are of type `usize` or ranges of `usize`\n  |\n  = help: the trait `SliceIndex<[{integer}; 3]>` is not implemented for `u32`\nhelp: cast the index to `usize`\n  |\n4 |     println!(\"{}\", values[index as usize]);\n  |                          +++++++++++",
      "why_it_fails": "A u32 cannot index a slice directly. The compiler refuses to guess whether the value fits; the cast is explicit, and a checked conversion can reject negatives before the index is used.",
      "fixed_code": "fn main() {\n    let index: u32 = 1;\n    let values = [10, 20, 30];\n\n    println!(\"{}\", values[index as usize]);\n    if let Some(value) = values.get(index as usize) {\n        println!(\"{value}\");\n    }\n}",
      "drill_prompt": "Take an i32 index from user input, convert it safely to usize, and return None for negatives or out-of-range values.",
      "drill_hint": "usize::try_from(index).ok()? rejects negatives; then values.get(i) returns Option<&T>. Do not cast with as before checking the sign.",
      "stage_title": "Values, Moves & Slices",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "stage": 2,
      "stage_title": "Borrowing & Aliasing",
      "track": "Foundations",
      "id": "one-writer-or-many-readers",
      "title": "One Writer or Many Readers",
      "duration_minutes": 12,
      "mental_model": "&T is a shared, read-only handle. &mut T is an exclusive handle. At any instant a value has either any number of shared borrows or exactly one exclusive borrow — never both. This is the data-race rule, enforced statically.",
      "broken_code": "fn main() {\n    let mut queue = Vec::new();\n    let first = &mut queue;\n    let second = &mut queue;\n    first.push(1);\n    second.push(2);\n    println!(\"{queue:?}\");\n}",
      "compiler_error": "error[E0499]: cannot borrow `queue` as mutable more than once at a time\n --> src/main.rs:4:18\n  |\n3 |     let first = &mut queue;\n  |                 ---------- first mutable borrow occurs here\n4 |     let second = &mut queue;\n  |                  ^^^^^^^^^^ second mutable borrow occurs here\n5 |     first.push(1);\n  |     ----- first borrow later used here",
      "why_it_fails": "Two exclusive handles could let one reallocate or overwrite memory the other assumes is stable. Rust rejects the alias rather than trusting you to keep them apart.",
      "fixed_code": "fn main() {\n    let mut queue = Vec::new();\n    {\n        let first = &mut queue;\n        first.push(1);\n    } // exclusive borrow ends at the closing brace\n    {\n        let second = &mut queue;\n        second.push(2);\n    }\n    println!(\"{queue:?}\");\n}",
      "drill_prompt": "Given &mut Vec<i32>, return the first and last elements as two mutable references at once. The naive &mut v[0] plus &mut v[len - 1] fails — find the safe split.",
      "drill_hint": "Use v.split_at_mut(1) and take the head from the first slice and the tail from the second. The split proves the ranges do not overlap.",
      "level": "Beginner"
    },
    {
      "stage": 2,
      "stage_title": "Borrowing & Aliasing",
      "track": "Foundations",
      "id": "aliasing-xor-mutation",
      "title": "Aliasing XOR Mutation",
      "duration_minutes": 10,
      "mental_model": "A shared reference freezes the value until its last use. Mutation needs the exclusive handle. In C++ a push_back can reallocate and leave your pointer dangling; here the aliasing is refused before the program exists.",
      "broken_code": "fn main() {\n    let mut scores = vec![10, 20, 30];\n    let top = &scores[0];\n    scores.push(40);\n    println!(\"top score: {top}\");\n}",
      "compiler_error": "error[E0502]: cannot borrow `scores` as mutable because it is also borrowed as immutable\n --> src/main.rs:4:5\n  |\n3 |     let top = &scores[0];\n  |                ------ immutable borrow occurs here\n4 |     scores.push(40);\n  |     ^^^^^^^^^^^^^^^ mutable borrow occurs here\n5 |     println!(\"top score: {top}\");\n  |                          --- immutable borrow later used here",
      "why_it_fails": "push may reallocate the buffer, invalidating top. The borrow is still live at the print, so the two uses genuinely overlap — this is not a false positive.",
      "fixed_code": "fn main() {\n    let mut scores = vec![10, 20, 30];\n    let top = scores[0]; // i32 is Copy: a snapshot, not a borrow\n    scores.push(40);\n    println!(\"top score: {top}\");\n}",
      "drill_prompt": "Write a function that reads v[0], pushes to v, then prints the value it read. Make it compile without cloning the whole Vec, and say which line ends the borrow.",
      "drill_hint": "Copy the element first for Copy types. For owned data, print or compute before the mutation, or use std::mem::take when you really need to move the whole buffer.",
      "level": "Beginner"
    },
    {
      "stage": 2,
      "stage_title": "Borrowing & Aliasing",
      "track": "Foundations",
      "id": "borrows-follow-control-flow",
      "title": "Borrows Follow Control Flow",
      "duration_minutes": 14,
      "mental_model": "Non-lexical lifetimes end a borrow at its last use, not at the end of the block. But a reference returned from a branch is live on every path that returns, so one shared borrow can be forced to span the whole if/else.",
      "broken_code": "use std::collections::HashMap;\n\nfn get_or_insert<'m>(\n    map: &'m mut HashMap<String, usize>,\n    key: &str,\n) -> &'m mut usize {\n    if let Some(value) = map.get(key) {\n        value\n    } else {\n        map.insert(key.to_string(), 0);\n        map.get_mut(key).unwrap()\n    }\n}\n\nfn main() {\n    let mut counts = HashMap::new();\n    *get_or_insert(&mut counts, \"atlas\") += 1;\n    println!(\"{counts:?}\");\n}",
      "compiler_error": "error[E0502]: cannot borrow `*map` as mutable because it is also borrowed as immutable\n  --> src/main.rs:10:9\n   |\n7  |     if let Some(value) = map.get(key) {\n   |                          ------------ immutable borrow occurs here\n8  |         value\n   |         ----- returning this value requires that `*map` is borrowed for `'m`\n9  |     } else {\n10 |         map.insert(key.to_string(), 0);\n   |         ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ mutable borrow occurs here",
      "why_it_fails": "The value returned from get is tied to the input lifetime, so it must stay live on the returning path. That makes the shared borrow concurrent with insert, which needs exclusive access. Control flow, not statement order, decides the overlap.",
      "fixed_code": "use std::collections::HashMap;\n\nfn get_or_insert(\n    map: &mut HashMap<String, usize>,\n    key: &str,\n) -> &mut usize {\n    map.entry(key.to_string()).or_insert(0)\n}\n\nfn main() {\n    let mut counts = HashMap::new();\n    *get_or_insert(&mut counts, \"atlas\") += 1;\n    println!(\"{counts:?}\");\n}",
      "drill_prompt": "Rewrite a two-step contains_key then insert into one entry() call, and explain which borrow it collapses.",
      "drill_hint": "entry() takes the exclusive borrow once and returns &mut V directly, so there is no shared borrow left to conflict with the insert.",
      "level": "Beginner"
    },
    {
      "stage": 2,
      "stage_title": "Borrowing & Aliasing",
      "track": "Foundations",
      "id": "dont-mutate-what-you-walk",
      "title": "Do Not Mutate What You Are Walking",
      "duration_minutes": 11,
      "mental_model": "for x in &v holds a shared borrow for the whole loop. Growing the Vec needs an exclusive borrow and may move the buffer. The iterator cursor would dangle — the same hazard as C++ iterator invalidation, caught at compile time.",
      "broken_code": "fn main() {\n    let mut events = vec![1, 2, 3];\n    for event in &events {\n        if *event == 2 {\n            events.push(*event);\n        }\n    }\n    println!(\"{events:?}\");\n}",
      "compiler_error": "error[E0502]: cannot borrow `events` as mutable because it is also borrowed as immutable\n --> src/main.rs:5:13\n  |\n3 |     for event in &events {\n  |                  ------- immutable borrow occurs here\n4 |         if *event == 2 {\n5 |             events.push(*event);\n  |             ^^^^^^^^^^^^^^^^^^^^ mutable borrow occurs here\n6 |         }\n7 |     }\n  |     - immutable borrow might be used here, when `event` is dropped",
      "why_it_fails": "The loop variable borrows from the Vec on every iteration, so the shared borrow spans the body. push needs exclusive access at the same moment, which the compiler cannot allow.",
      "fixed_code": "fn main() {\n    let mut events = vec![1, 2, 3];\n    let additions: Vec<i32> = events\n        .iter()\n        .filter(|value| **value == 2)\n        .copied()\n        .collect();\n    events.extend(additions);\n    println!(\"{events:?}\");\n}",
      "drill_prompt": "Double every even number in a Vec<i32> in place without allocating a second Vec and without holding a borrow across a push.",
      "drill_hint": "Iterate with iter_mut() and mutate through the element: for x in v.iter_mut() { if *x % 2 == 0 { *x *= 2; } }. The container is never reallocated.",
      "level": "Beginner"
    },
    {
      "id": "disjoint-field-borrows",
      "stage": 2,
      "title": "Disjoint Fields Can Be Borrowed Together",
      "duration_minutes": 12,
      "mental_model": "The borrow checker tracks places, not just variables: &mut pair.left and &mut pair.right are disjoint and may coexist. A method taking &mut self borrows the whole struct, so its return freezes every field.",
      "broken_code": "struct Pair {\n    left: i32,\n    right: i32,\n}\n\nimpl Pair {\n    fn left_mut(&mut self) -> &mut i32 {\n        &mut self.left\n    }\n}\n\nfn main() {\n    let mut pair = Pair { left: 1, right: 2 };\n    let left = pair.left_mut();\n    let right = &mut pair.right;\n    *left += 10;\n    *right += 20;\n    println!(\"{left} {right}\");\n}",
      "compiler_error": "error[E0499]: cannot borrow `pair.right` as mutable more than once at a time\n --> src/main.rs:14:17\n   |\n13 |     let left = pair.left_mut();\n   |                     --------- first mutable borrow occurs here\n14 |     let right = &mut pair.right;\n   |                      ^^^^^^^^^^ second mutable borrow occurs here\n15 |     *left += 10;\n   |          ----- first borrow later used here",
      "why_it_fails": "left_mut returns a reference tied to the whole &mut self, so pair is exclusively borrowed while left lives. Direct field borrows tell the compiler exactly which places are used, so left and right can be split.",
      "fixed_code": "struct Pair {\n    left: i32,\n    right: i32,\n}\n\nfn main() {\n    let mut pair = Pair { left: 1, right: 2 };\n    let (left, right) = (&mut pair.left, &mut pair.right);\n    *left += 10;\n    *right += 20;\n    println!(\"{left} {right}\");\n}",
      "drill_prompt": "Add a method that returns both fields mutably, then replace it with two independent field borrows at the call site. Compare what each version freezes.",
      "drill_hint": "Inside a method, (&mut self.left, &mut self.right) is a disjoint split. Outside, the same pair of field borrows works; a method returning only one field still borrows all of self.",
      "stage_title": "Borrowing & Aliasing",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "id": "closures-hold-borrows",
      "stage": 2,
      "title": "Closures Hold Their Captures",
      "duration_minutes": 12,
      "mental_model": "A closure that mutates a captured variable holds a mutable borrow until the closure’s last use. Passing &mut to a function borrows only for the call, giving the checker a much shorter region.",
      "broken_code": "fn main() {\n    let mut total = 0;\n    let mut add = |value: i32| {\n        total += value;\n    };\n    add(2);\n    total += 1;\n    add(3);\n    println!(\"{total}\");\n}",
      "compiler_error": "error[E0499]: cannot borrow `total` as mutable more than once at a time\n --> src/main.rs:7:5\n  |\n3 |     let mut add = |value: i32| {\n  |                   -------------- first mutable borrow occurs here\n...\n7 |     total += 1;\n  |     ^^^^^ second mutable borrow occurs here\n8 |     add(3);\n  |     --- first borrow later used here",
      "why_it_fails": "add is still live for the second call, so its exclusive capture of total spans the direct mutation. C++ lambdas capture by reference without tracking the overlap.",
      "fixed_code": "fn add(total: &mut i32, value: i32) {\n    *total += value;\n}\n\nfn main() {\n    let mut total = 0;\n    add(&mut total, 2);\n    total += 1;\n    add(&mut total, 3);\n    println!(\"{total}\");\n}",
      "drill_prompt": "Sum into a local through a closure, mutate the local between calls, then fix it by ending the closure’s life or by passing &mut to a function.",
      "drill_hint": "Call drop(add) or wrap the closure in a block before the direct mutation. A function taking &mut i32 borrows only for the call.",
      "stage_title": "Borrowing & Aliasing",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "id": "move-while-borrowed",
      "stage": 2,
      "title": "You Cannot Move an Owner While It Is Borrowed",
      "duration_minutes": 11,
      "mental_model": "A shared borrow keeps the owner pinned until the borrow’s last use. Moving the owner would leave the borrow pointing at a dead binding, so the compiler ends the overlap first.",
      "broken_code": "fn main() {\n    let name = String::from(\"atlas\");\n    let view = &name;\n    let owned = name;\n    println!(\"{view} {owned}\");\n}",
      "compiler_error": "error[E0505]: cannot move out of `name` because it is borrowed\n --> src/main.rs:4:17\n  |\n3 |     let view = &name;\n  |                ----- borrow of `name` occurs here\n4 |     let owned = name;\n  |                 ^^^^ move out of `name` occurs here\n5 |     println!(\"{view} {owned}\");\n  |               ---- borrow later used here",
      "why_it_fails": "view is used after the move, so the borrow is still live. Non-lexical lifetimes shorten a borrow only when no later use exists; here the print keeps it alive.",
      "fixed_code": "fn main() {\n    let name = String::from(\"atlas\");\n    let view = &name;\n    println!(\"{view}\"); // last use of the borrow\n    let owned = name;   // move after the borrow ends\n    println!(\"{owned}\");\n}",
      "drill_prompt": "Borrow a Vec, move it into a function, and keep using the reference. Reorder the statements so the reference’s last use precedes the move.",
      "drill_hint": "Print through the reference before the move; after the move only the new owner is valid. Clone only when both values must outlive each other.",
      "stage_title": "Borrowing & Aliasing",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "id": "temporary-dropped-while-borrowed",
      "stage": 2,
      "title": "Temporaries Drop at the Semicolon",
      "duration_minutes": 13,
      "mental_model": "A temporary lives to the end of its statement unless a borrow extends it. trim returns a slice of the String, so the String must outlive the slice; binding it gives the slice a real owner.",
      "broken_code": "fn main() {\n    let word = String::from(\" atlas \").trim();\n    println!(\"{word}\");\n}",
      "compiler_error": "error[E0716]: temporary value dropped while borrowed\n --> src/main.rs:2:16\n  |\n2 |     let word = String::from(\" atlas \").trim();\n  |                ^^^^^^^^^^^^^^^^^^^^^^^^     - temporary value is freed at the end of this statement\n  |                |\n  |                creates a temporary value which is freed while still in use\n3 |     println!(\"{word}\");\n  |                ---- borrow later used here\n  |\nhelp: consider using a `let` binding to create a longer lived value\n  |\n2 |     let owned = String::from(\" atlas \");\n  |     let word = owned.trim();",
      "why_it_fails": "The String is dropped at the semicolon while word is used on the next line. C++ would leave a dangling string_view; Rust tracks the temporary and rejects the lifetime.",
      "fixed_code": "fn main() {\n    let owned = String::from(\" atlas \");\n    let word = owned.trim();\n    println!(\"{word}\");\n}",
      "drill_prompt": "Build a &str from a temporary String with split, fix it with a binding, then return the slice from a function and see what lifetime it needs.",
      "drill_hint": "Bind the owner first: let owned = String::from(...); let part = owned.trim();. A function returning a slice ties it to an input: fn first(s: &str) -> &str.",
      "stage_title": "Borrowing & Aliasing",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "id": "swap-two-slots",
      "stage": 2,
      "title": "Swapping Two Slots Needs One Borrow",
      "duration_minutes": 12,
      "mental_model": "Two &mut expressions into the same slice are two exclusive borrows of the container, even when the indices differ. Slice::swap takes one &mut self and checks the indices internally.",
      "broken_code": "fn main() {\n    let mut values = [1, 2, 3];\n    std::mem::swap(&mut values[0], &mut values[1]);\n    println!(\"{values:?}\");\n}",
      "compiler_error": "error[E0499]: cannot borrow `values[_]` as mutable more than once at a time\n --> src/main.rs:3:22\n  |\n3 |     std::mem::swap(&mut values[0], &mut values[1]);\n  |                      ^^^^^^^^^^^  ----------- second mutable borrow occurs here\n  |                      |\n  |                      first mutable borrow occurs here\n  |\n  = note: two distinct indices are not proof of disjoint borrows to the compiler",
      "why_it_fails": "The compiler sees two IndexMut calls on values, not two proven-disjoint places. swap receives one mutable borrow and performs the exchange behind the method boundary.",
      "fixed_code": "fn main() {\n    let mut values = [1, 2, 3];\n    values.swap(0, 1);\n    println!(\"{values:?}\");\n}",
      "drill_prompt": "Swap the first and last elements of a Vec with mem::swap, then fix it with slice::swap. Add a get_mut-based version for indices that arrive at runtime.",
      "drill_hint": "values.swap(0, len - 1) needs one mutable borrow. For arbitrary pairs, split_at_mut proves disjointness, or check get_mut twice and handle None.",
      "stage_title": "Borrowing & Aliasing",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "id": "nested-mutable-iteration",
      "stage": 2,
      "title": "Nested Iteration Over One Vec",
      "duration_minutes": 13,
      "mental_model": "The inner iter_mut needs an exclusive borrow while the outer iterator still holds one. Indices plus a copied value, or split_at_mut, avoid two live iterators over the same buffer.",
      "broken_code": "fn main() {\n    let mut values = vec![1, 2, 3];\n    for (i, a) in values.iter_mut().enumerate() {\n        for b in values.iter_mut() {\n            *b += *a + i as i32;\n        }\n    }\n    println!(\"{values:?}\");\n}",
      "compiler_error": "error[E0499]: cannot borrow `values` as mutable more than once at a time\n --> src/main.rs:4:18\n  |\n3 |     for (i, a) in values.iter_mut().enumerate() {\n  |                   ------ first mutable borrow occurs here\n4 |         for b in values.iter_mut() {\n  |                  ^^^^^^ second mutable borrow occurs here\n...\n7 |     }\n  |     - first borrow later used here",
      "why_it_fails": "The outer iterator’s exclusive borrow is live for the whole loop, so the inner iter_mut overlaps it. The compiler cannot treat the same Vec as two independent buffers.",
      "fixed_code": "fn main() {\n    let mut values = vec![1, 2, 3];\n    for i in 0..values.len() {\n        let a = values[i]; // copy before the mutable pass\n        for b in &mut values {\n            *b += a + i as i32;\n        }\n    }\n    println!(\"{values:?}\");\n}",
      "drill_prompt": "Add the sum of all elements to every element. Try nested iter_mut, then fix it by computing the sum first and iterating once.",
      "drill_hint": "Borrow immutably to compute the sum, let the borrow end, then take one &mut pass. For pairwise work, split_at_mut or indices with copied values avoid two live iterators.",
      "stage_title": "Borrowing & Aliasing",
      "track": "Foundations",
      "level": "Beginner"
    },
    {
      "stage": 3,
      "stage_title": "Enums, Matching & Result",
      "track": "Type system",
      "id": "option-is-a-type-not-a-null",
      "title": "Option Is a Type, Not a Null",
      "duration_minutes": 10,
      "mental_model": "Absence is encoded in the type. Option<T> is an enum of None or Some(T), so the compiler forces you to handle the missing case before you can touch the payload. There is no implicit null to dereference.",
      "broken_code": "fn find_user(id: u32) -> Option<String> {\n    if id == 7 { Some(String::from(\"ada\")) } else { None }\n}\n\nfn main() {\n    let user = find_user(7);\n    println!(\"{} chars\", user.len());\n}",
      "compiler_error": "error[E0599]: no method named `len` found for enum `Option<String>` in the current scope\n --> src/main.rs:7:30\n  |\n2 | fn find_user(id: u32) -> Option<String> {\n  |                           ------------- the method `len` is available on `String`\n...\n7 |     println!(\"{} chars\", user.len());\n  |                              ^^^ method not found in `Option<String>`\n  |\n  = help: items from traits can only be used if the trait is in scope\n  = note: the method `len` exists on the type `String`\n  = help: consider using `Option::map` to apply the method to the contained value",
      "why_it_fails": "Option<String> is not a String and does not dereference to one. The payload might not exist, so any method call must be reached through match, if let, or a combinator.",
      "fixed_code": "fn find_user(id: u32) -> Option<String> {\n    if id == 7 { Some(String::from(\"ada\")) } else { None }\n}\n\nfn main() {\n    match find_user(7) {\n        Some(name) => println!(\"{name} has {} chars\", name.len()),\n        None => println!(\"no such user\"),\n    }\n}",
      "drill_prompt": "Write fn initial(name: Option<&str>) -> char returning ? for None or an empty string, and the first uppercase letter otherwise.",
      "drill_hint": "name.and_then(|n| n.chars().next()).map(|c| c.to_ascii_uppercase()).unwrap_or('?') keeps it to one expression.",
      "level": "Intermediate"
    },
    {
      "stage": 3,
      "stage_title": "Enums, Matching & Result",
      "track": "Type system",
      "id": "match-must-cover-the-type",
      "title": "Match Must Cover the Type",
      "duration_minutes": 12,
      "mental_model": "match is a total function over the enum variants. Add a variant and every exhaustive match stops compiling — a free refactor checklist. The wildcard arm is an opt-out; a named arm is a promise.",
      "broken_code": "enum State {\n    Idle,\n    Running,\n    Failed(String),\n}\n\nfn label(state: State) -> &'static str {\n    match state {\n        State::Idle => \"idle\",\n        State::Running => \"running\",\n    }\n}\n\nfn main() {\n    println!(\"{}\", label(State::Failed(String::from(\"timeout\"))));\n}",
      "compiler_error": "error[E0004]: non-exhaustive patterns: `State::Failed(_)` not covered\n --> src/main.rs:8:11\n  |\n8 |     match state {\n  |           ^^^^^ pattern `State::Failed(_)` not covered\n  |\n  = note: the matched value is of type `State`\n  = note: `State` is a non-empty enum, so a match must cover every variant\nhelp: ensure that all possible cases are being handled\n  |\n9 |         State::Idle => \"idle\",\n10 |         State::Running => \"running\",\n11 |         State::Failed(_) => todo!(),\n  |         ++++++++++++++++++++++++++++",
      "why_it_fails": "The compiler cannot invent behaviour for Failed, and it will not silently fall through the way a C switch does. Refusing is the safe default; a runtime panic is not.",
      "fixed_code": "enum State {\n    Idle,\n    Running,\n    Failed(String),\n}\n\nfn label(state: &State) -> &'static str {\n    match state {\n        State::Idle => \"idle\",\n        State::Running => \"running\",\n        State::Failed(_) => \"failed\",\n    }\n}\n\nfn main() {\n    println!(\"{}\", label(&State::Failed(String::from(\"timeout\"))));\n}",
      "drill_prompt": "Add TimedOut(Duration) to an enum with three existing arms and let the compiler list every match that must change.",
      "drill_hint": "Do not add _ =>. Use the errors as a to-do list; reserve the wildcard for genuinely open enums such as a non-exhaustive FFI enum.",
      "level": "Intermediate"
    },
    {
      "stage": 3,
      "stage_title": "Enums, Matching & Result",
      "track": "Type system",
      "id": "question-mark-needs-a-compatible-return",
      "title": "? Needs a Compatible Return",
      "duration_minutes": 13,
      "mental_model": "? is early-return sugar: on Err(e) it returns Err(From::from(e)); on Ok(v) it unwraps to v. It type-checks only where the function return type can absorb that error, which is why the signature is the first thing to read.",
      "broken_code": "fn parse_port(text: &str) -> u16 {\n    let port: u16 = text.trim().parse()?;\n    port\n}\n\nfn main() {\n    println!(\"{}\", parse_port(\"8080\"));\n}",
      "compiler_error": "error[E0277]: the `?` operator can only be used in a function that returns `Result` or `Option` (or another type that implements `FromResidual`)\n --> src/main.rs:2:40\n  |\n1 | fn parse_port(text: &str) -> u16 {\n  | ------------------------------ this function should return `Result` or `Option` to accept `?`\n2 |     let port: u16 = text.trim().parse()?;\n  |                                        ^ cannot use the `?` operator in a function that returns `u16`\n  |\n  = note: the trait `FromResidual<Result<Infallible, ParseIntError>>` is not implemented for `u16`",
      "why_it_fails": "A u16 return has no error channel. The operator must return something, so the signature has to name the failure type — or you must handle the Result locally with match or unwrap.",
      "fixed_code": "use std::num::ParseIntError;\n\nfn parse_port(text: &str) -> Result<u16, ParseIntError> {\n    let port: u16 = text.trim().parse()?;\n    Ok(port)\n}\n\nfn main() {\n    println!(\"{:?}\", parse_port(\"8080\"));\n    println!(\"{:?}\", parse_port(\"eighty\"));\n}",
      "drill_prompt": "Chain two fallible steps — parse a u16, then reject port 0 — in a function returning Result<u16, String>, using ? once and one map_err.",
      "drill_hint": "let p: u16 = s.parse().map_err(|e| format!(\"bad port: {e}\"))?; then early-return Err for zero. The final Ok(p) closes the channel.",
      "level": "Intermediate"
    },
    {
      "stage": 3,
      "stage_title": "Enums, Matching & Result",
      "track": "Type system",
      "id": "one-error-type-per-boundary",
      "title": "One Error Type per Boundary",
      "duration_minutes": 16,
      "mental_model": "? converts with From. A function can only propagate errors its return type can represent, so choose one error enum per API boundary and implement From for each source. Libraries expose variants; binaries can box the trait object.",
      "broken_code": "use std::num::ParseIntError;\n\nfn load(text: &str) -> Result<u32, ParseIntError> {\n    let base: u32 = text.trim().parse()?;\n    let port = std::env::var(\"PORT\")?;\n    Ok(base + port.len() as u32)\n}\n\nfn main() {\n    println!(\"{:?}\", load(\"7\"));\n}",
      "compiler_error": "error[E0277]: `?` couldn't convert the error to `ParseIntError`\n --> src/main.rs:5:37\n  |\n3 | fn load(text: &str) -> Result<u32, ParseIntError> {\n  |                        -------------------------- expected `ParseIntError` because of this\n4 |     let base: u32 = text.trim().parse()?;\n5 |     let port = std::env::var(\"PORT\")?;\n  |                                        ^ the trait `From<VarError>` is not implemented for `ParseIntError`\n  |\n  = note: the question mark operation (`?`) implicitly performs a conversion on the error value using the `From` trait\n  = note: required because of the requirements on the impl of `FromResidual<Result<Infallible, VarError>>` for `Result<u32, ParseIntError>`",
      "why_it_fails": "ParseIntError has no conversion from VarError, and the orphan rule stops you adding one to the standard library type. The function needs an error type that can represent both failures.",
      "fixed_code": "use std::env;\nuse std::fmt;\nuse std::num::ParseIntError;\n\n#[derive(Debug)]\nenum LoadError {\n    Parse(ParseIntError),\n    Env(env::VarError),\n}\n\nimpl From<ParseIntError> for LoadError {\n    fn from(error: ParseIntError) -> Self { Self::Parse(error) }\n}\n\nimpl From<env::VarError> for LoadError {\n    fn from(error: env::VarError) -> Self { Self::Env(error) }\n}\n\nimpl fmt::Display for LoadError {\n    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {\n        match self {\n            Self::Parse(error) => write!(f, \"bad number: {error}\"),\n            Self::Env(error) => write!(f, \"bad env: {error}\"),\n        }\n    }\n}\n\nimpl std::error::Error for LoadError {}\n\nfn load(text: &str) -> Result<u32, LoadError> {\n    let base: u32 = text.trim().parse()?;\n    let port = env::var(\"PORT\")?;\n    Ok(base + port.len() as u32)\n}\n\nfn main() {\n    println!(\"{:?}\", load(\"7\"));\n}",
      "drill_prompt": "Add a third failure, std::io::Error, to a two-variant error enum without touching the function body — only the enum, its From impl, and its Display arm.",
      "drill_hint": "One From impl per source type is all ? needs. In a larger crate this is the boilerplate thiserror exists to generate.",
      "level": "Intermediate"
    },
    {
      "id": "let-else-must-diverge",
      "stage": 3,
      "title": "let-else Must Diverge",
      "duration_minutes": 13,
      "mental_model": "let-else binds on success and runs a diverging block on failure. The block must return, break, continue, or panic; falling through would leave the binding uninitialized.",
      "broken_code": "fn main() {\n    let Some(value) = Some(7) else {\n        println!(\"missing\");\n    };\n    println!(\"{value}\");\n}",
      "compiler_error": "error[E0308]: `else` clause of `let...else` does not diverge\n --> src/main.rs:2:34\n  |\n2 |     let Some(value) = Some(7) else {\n  |  __________________________________^\n3 | |         println!(\"missing\");\n4 | |     };\n  | |_____^ expected `!`, found `()`\n  |\n  = note: `let...else` may not fall through, consider using `return`, `break`, or `continue`\nhelp: add `return` or diverge\n  |\n3 |         println!(\"missing\");\n  |         ++++++++++++++++++++ return;",
      "why_it_fails": "println returns (), so the else branch would continue with value unbound. The else block must have type ! (never), not ().",
      "fixed_code": "fn main() {\n    let Some(value) = Some(7) else {\n        println!(\"missing\");\n        return;\n    };\n    println!(\"{value}\");\n}",
      "drill_prompt": "Use let-else on an Option and a Result with return in the else block. Then remove the return and read the error.",
      "drill_hint": "let Ok(value) = result else { return; };. Inside a loop, continue also diverges. panic! works but is not error handling.",
      "stage_title": "Enums, Matching & Result",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "id": "collecting-results",
      "stage": 3,
      "title": "Collect Into Result to Stop at the First Error",
      "duration_minutes": 14,
      "mental_model": "collect is generic over the target. Vec<Result<T, E>> keeps every result; Result<Vec<T>, E> stops at the first error because Result implements FromIterator for that shape.",
      "broken_code": "fn main() {\n    let values = [\"1\", \"two\", \"3\"];\n    let numbers: Vec<i32> = values\n        .iter()\n        .map(|value| value.parse())\n        .collect();\n    println!(\"{numbers:?}\");\n}",
      "compiler_error": "error[E0277]: a value of type `Vec<i32>` cannot be built from an iterator over elements of type `Result<i32, ParseIntError>`\n --> src/main.rs:6:9\n  |\n3 |     let numbers: Vec<i32> = values\n  |                             ------ the iterator is created here\n...\n6 |         .collect();\n  |         ^^^^^^^^^^^ value of type `Vec<i32>` cannot be built from `std::iter::Iterator<Item=Result<i32, ParseIntError>>`\n  |\n  = help: the trait `FromIterator<Result<i32, ParseIntError>>` is not implemented for `Vec<i32>`\n  = help: the trait `FromIterator<Result<A, E>>` is implemented for `Result<Vec<A>, E>`\nhelp: consider using `Result::collect` to stop at the first error",
      "why_it_fails": "The annotation asks for Vec<i32>, but the iterator yields Results. Vec<i32> has no FromIterator<Result<i32, E>> implementation; the target type decides whether errors short-circuit or are kept.",
      "fixed_code": "fn main() {\n    let values = [\"1\", \"two\", \"3\"];\n    let numbers: Result<Vec<i32>, _> = values\n        .iter()\n        .map(|value| value.parse())\n        .collect();\n    println!(\"{numbers:?}\");\n}",
      "drill_prompt": "Collect into Result<Vec<i32>, _> and print the first failure. Then collect into Vec<Result<...>> and count successes and failures separately.",
      "drill_hint": "Swap the annotation to Result<Vec<_>, _>; the same chain short-circuits. For the full list, collect into Vec<Result<_, _>> and partition or filter by is_ok.",
      "stage_title": "Enums, Matching & Result",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "id": "option-to-result",
      "stage": 3,
      "title": "? Does Not Convert Option to Result",
      "duration_minutes": 12,
      "mental_model": "Option and Result both support ?, but not interchangeably: ? unwraps the success variant and returns the failure variant of the same family. Converting Option to Result requires choosing an error value first.",
      "broken_code": "fn first_char(text: &str) -> Result<char, String> {\n    let ch = text.chars().next()?;\n    Ok(ch)\n}\n\nfn main() {\n    println!(\"{:?}\", first_char(\"atlas\"));\n}",
      "compiler_error": "error[E0277]: the `?` operator can only be used on `Result`s, not `Option`s, in a function that returns `Result`\n --> src/main.rs:2:31\n  |\n1 | fn first_char(text: &str) -> Result<char, String> {\n  | ------------------------------ this function returns a `Result`\n2 |     let ch = text.chars().next()?;\n  |                               ^ cannot use `?` on `Option` in a function that returns `Result`\n  |\nhelp: use `Option::ok_or` to convert the `Option` to a `Result`\n  |\n2 |     let ch = text.chars().next().ok_or(\"empty string\")?;\n  |                               ++++++++++++++++++++++++",
      "why_it_fails": "next returns Option<char> while the function returns Result<char, String>. None carries no error payload, so the conversion has to supply one explicitly.",
      "fixed_code": "fn first_char(text: &str) -> Result<char, String> {\n    let ch = text\n        .chars()\n        .next()\n        .ok_or_else(|| String::from(\"empty string\"))?;\n    Ok(ch)\n}\n\nfn main() {\n    println!(\"{:?}\", first_char(\"atlas\"));\n}",
      "drill_prompt": "Convert an Option<&str> with ok_or_else, add ? in a Result-returning function, and explain where the error value comes from.",
      "drill_hint": "text.chars().next().ok_or_else(|| String::from(\"empty\"))?. Use ok_or when the error is cheap and already constructed.",
      "stage_title": "Enums, Matching & Result",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "id": "pattern-guards-cannot-move",
      "stage": 3,
      "title": "Match Guards Cannot Move Their Bindings",
      "duration_minutes": 14,
      "mental_model": "A match guard runs before an arm is chosen, so bindings are still borrowed. Moving out in a guard would leave the value half-consumed if the guard fails and the next arm runs.",
      "broken_code": "fn main() {\n    let value = Some(String::from(\"atlas\"));\n    match value {\n        Some(text) if text.into_bytes().len() > 3 => println!(\"{text}\"),\n        Some(text) => println!(\"short {text}\"),\n        None => println!(\"none\"),\n    }\n}",
      "compiler_error": "error[E0507]: cannot move out of `text` in pattern guard\n --> src/main.rs:4:23\n  |\n3 |         Some(text) if text.into_bytes().len() > 3 => println!(\"{text}\"),\n  |              ----     ^^^^ move occurs because `text` has type `String`,\n  |              |             which does not implement the `Copy` trait\n  |              |\n  |              variable bound here\n  |\n  = note: variables bound in patterns cannot be moved from until after the pattern guard",
      "why_it_fails": "into_bytes takes self by value. If the guard fails, the next arm still needs the String, so the compiler forbids moving it before the arm is selected.",
      "fixed_code": "fn main() {\n    let value = Some(String::from(\"atlas\"));\n    match value {\n        Some(text) if text.len() > 3 => println!(\"{text}\"),\n        Some(text) => println!(\"short {text}\"),\n        None => println!(\"none\"),\n    }\n}",
      "drill_prompt": "Use a guard that checks a String’s length, then one that parses it. Keep the guard borrowing and move the String in the arm body.",
      "drill_hint": "Some(text) if text.len() > 3 borrows. Some(text) => consume(text) moves after the guard passes. Parsing in a guard should borrow or return a bool.",
      "stage_title": "Enums, Matching & Result",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "id": "question-mark-wrong-family",
      "stage": 3,
      "title": "? Only Crosses Within One Family",
      "duration_minutes": 13,
      "mental_model": "? unwraps the success variant and returns the failure variant of the function’s family. Result in an Option function fails, and Option in a Result function fails; convert explicitly with ok or ok_or.",
      "broken_code": "fn first_number(text: &str) -> Option<char> {\n    let number: u32 = text.trim().parse()?;\n    number.to_string().chars().next()\n}\n\nfn main() {\n    println!(\"{:?}\", first_number(\"7\"));\n}",
      "compiler_error": "error[E0277]: the `?` operator can only be used on `Option`s, not `Result`s, in a function that returns `Option`\n --> src/main.rs:2:40\n  |\n1 | fn first_number(text: &str) -> Option<char> {\n  | -------------------------------- this function returns an `Option`\n2 |     let number: u32 = text.trim().parse()?;\n  |                                        ^ cannot use `?` on `Result` in a function that returns `Option`\n  |\nhelp: use `Result::ok` to convert the `Result` to an `Option`\n  |\n2 |     let number: u32 = text.trim().parse().ok()?;\n  |                                        +++++++",
      "why_it_fails": "parse returns Result<u32, ParseIntError> while the function returns Option<char>. A parse error has no None payload, so the compiler will not silently discard the cause.",
      "fixed_code": "fn first_number(text: &str) -> Option<char> {\n    let number: u32 = text.trim().parse().ok()?;\n    number.to_string().chars().next()\n}\n\nfn main() {\n    println!(\"{:?}\", first_number(\"7\"));\n}",
      "drill_prompt": "Convert a parse Result to Option with ok(), then convert an Option back with ok_or. Explain what information each conversion discards or invents.",
      "drill_hint": "Result::ok drops the error detail. Option::ok_or invents an error value. Pick based on whether the caller needs the cause.",
      "stage_title": "Enums, Matching & Result",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "id": "match-on-reference-moves",
      "stage": 3,
      "title": "Matching a Reference Does Not Copy the Payload",
      "duration_minutes": 14,
      "mental_model": "Match ergonomics bind references when the scrutinee is a reference. Writing *message asks for the value, which would move it out of a borrow; match the reference and clone only when ownership is genuinely needed.",
      "broken_code": "enum Message {\n    Text(String),\n    Quit,\n}\n\nfn render(message: &Message) -> String {\n    match *message {\n        Message::Text(text) => text,\n        Message::Quit => String::from(\"quit\"),\n    }\n}\n\nfn main() {\n    let message = Message::Text(String::from(\"atlas\"));\n    println!(\"{}\", render(&message));\n}",
      "compiler_error": "error[E0507]: cannot move out of `*message` which is behind a shared reference\n --> src/main.rs:8:11\n  |\n8 |     match *message {\n  |           ^^^^^^^^ move occurs because `Message` has type `Message`,\n  |                    which does not implement the `Copy` trait\n  |\nhelp: consider borrowing here\n  |\n8 |     match message {\n  |           +++++++",
      "why_it_fails": "Message does not implement Copy and message only holds a shared reference. Moving text out would leave the caller’s enum partially moved while the borrow is still active.",
      "fixed_code": "enum Message {\n    Text(String),\n    Quit,\n}\n\nfn render(message: &Message) -> &str {\n    match message {\n        Message::Text(text) => text,\n        Message::Quit => \"quit\",\n    }\n}\n\nfn main() {\n    let message = Message::Text(String::from(\"atlas\"));\n    println!(\"{}\", render(&message));\n}",
      "drill_prompt": "Write a function returning &str for the text variant and a static for Quit. Then change the signature to String and add the clone explicitly where ownership is required.",
      "drill_hint": "Match message, not *message, to bind &String; return it as &str. If the caller needs an owned value, call to_owned after the match.",
      "stage_title": "Enums, Matching & Result",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "stage": 4,
      "stage_title": "Traits & Generics",
      "track": "Type system",
      "id": "bounds-are-the-contract",
      "title": "Bounds Are the Contract",
      "duration_minutes": 12,
      "mental_model": "A generic parameter starts with zero capabilities. Trait bounds are the capabilities you grant, checked once per call site and then monomorphized like a C++ template — except the error names the missing bound instead of a wall of template noise.",
      "broken_code": "trait Shape {\n    fn area(&self) -> f64;\n}\n\nfn largest<T>(items: &[T]) -> &T {\n    let mut best = &items[0];\n    for item in items {\n        if item.area() > best.area() {\n            best = item;\n        }\n    }\n    best\n}\n\nstruct Square(f64);\nimpl Shape for Square {\n    fn area(&self) -> f64 { self.0 * self.0 }\n}\n\nfn main() {\n    let shapes = [Square(2.0), Square(3.0)];\n    println!(\"{}\", largest(&shapes).area());\n}",
      "compiler_error": "error[E0599]: no method named `area` found for type parameter `T` in the current scope\n --> src/main.rs:8:12\n  |\n5 | fn largest<T>(items: &[T]) -> &T {\n  |            - method `area` not found for this type parameter\n...\n8 |         if item.area() > best.area() {\n  |            ^^^^ method not found in `&T`\n  |\n  = help: items from traits can only be used if the type parameter is bounded by the trait\nhelp: consider restricting type parameter `T`\n  |\n5 | fn largest<T: Shape>(items: &[T]) -> &T {\n  |             +++++++",
      "why_it_fails": "T could be any type, including one with no area method. Without a bound the compiler cannot prove the call is valid, and Rust does not defer that check to the call site the way an unconstrained template might.",
      "fixed_code": "trait Shape {\n    fn area(&self) -> f64;\n}\n\nfn largest<T: Shape>(items: &[T]) -> &T {\n    let mut best = &items[0];\n    for item in items {\n        if item.area() > best.area() {\n            best = item;\n        }\n    }\n    best\n}\n\nstruct Square(f64);\nimpl Shape for Square {\n    fn area(&self) -> f64 { self.0 * self.0 }\n}\n\nfn main() {\n    let shapes = [Square(2.0), Square(3.0)];\n    println!(\"{}\", largest(&shapes).area());\n}",
      "drill_prompt": "Add a Named trait and change one function to accept T: Shape + Named, then print the name of the largest shape alongside its area.",
      "drill_hint": "fn largest<T: Shape + Named>(items: &[T]) -> &T, or the where-clause form. Multiple bounds are additive; method resolution sees all of them.",
      "level": "Intermediate"
    },
    {
      "stage": 4,
      "stage_title": "Traits & Generics",
      "track": "Type system",
      "id": "not-every-trait-fits-behind-dyn",
      "title": "Not Every Trait Fits Behind dyn",
      "duration_minutes": 14,
      "mental_model": "dyn Trait is a fat pointer: data plus a vtable with a fixed layout. Generic methods would need one entry per type at runtime, so they make a trait non-object-safe. A Self: Sized bound removes a method from the vtable and restores safety.",
      "broken_code": "trait Store {\n    fn put<T: std::fmt::Display>(&self, value: T);\n}\n\nfn register(store: &dyn Store) {\n    store.put(1);\n}\n\nfn main() {}",
      "compiler_error": "error[E0038]: the trait `Store` cannot be made into an object\n --> src/main.rs:5:21\n  |\n5 | fn register(store: &dyn Store) {\n  |                      ^^^^^^^^^ `Store` cannot be made into an object\n  |\nnote: for a trait to be made into an object, it must be object-safe\n --> src/main.rs:2:5\n  |\n2 |     fn put<T: std::fmt::Display>(&self, value: T);\n  |     ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ this method has generic type parameters\n  |\n  = note: consider moving the generic parameter to the trait, or using a `where Self: Sized` bound",
      "why_it_fails": "The vtable has to be built from the concrete type at runtime, but a generic method would require an entry for every T that ever exists. monomorphization cannot produce a single vtable for an unbounded family.",
      "fixed_code": "use std::fmt::Display;\n\ntrait Store {\n    fn put(&self, value: &dyn Display);\n\n    // Not object-safe, so keep it out of the vtable.\n    fn put_owned<T: Display>(&self, value: T)\n    where\n        Self: Sized,\n    {\n        let text = value.to_string();\n        self.put(&text);\n    }\n}\n\nstruct Memory;\nimpl Store for Memory {\n    fn put(&self, value: &dyn Display) {\n        println!(\"{value}\");\n    }\n}\n\nfn register(store: &dyn Store) {\n    store.put(&42);\n}\n\nfn main() {\n    register(&Memory);\n}",
      "drill_prompt": "Take a trait with fn size(&self) -> usize and add a method that cannot be object-safe. Hide the second behind where Self: Sized and confirm Box<dyn Trait> still compiles.",
      "drill_hint": "Any generic method or one returning Self breaks object safety. The Sized bound excludes the method from the vtable, so dyn remains legal.",
      "level": "Intermediate"
    },
    {
      "stage": 4,
      "stage_title": "Traits & Generics",
      "track": "Type system",
      "id": "adapters-are-lazy-collectors-are-not",
      "title": "Adapters Are Lazy, Collectors Are Not",
      "duration_minutes": 13,
      "mental_model": "map, filter, take, and zip build a lazy chain with no allocation. A collector — collect, sum, try_for_each — drives it once. The cost shows up at the collector, and a chain of adapters compiles down to a loop.",
      "broken_code": "struct Row {\n    name: String,\n    active: bool,\n}\n\nfn active_names(rows: &[Row]) -> Vec<String> {\n    rows.iter()\n        .filter(|row| row.active)\n        .map(|row| row.name)\n        .collect()\n}\n\nfn main() {\n    let rows = vec![Row {\n        name: String::from(\"ada\"),\n        active: true,\n    }];\n    println!(\"{:?}\", active_names(&rows));\n}",
      "compiler_error": "error[E0507]: cannot move out of `row.name` which is behind a shared reference\n --> src/main.rs:9:24\n  |\n9 |         .map(|row| row.name)\n  |                        ^^^^^^^^ move occurs because `row.name` has type `String`,\n  |                                 which does not implement the `Copy` trait\n  |\nhelp: consider cloning the value if the performance cost is acceptable\n  |\n9 |         .map(|row| row.name.clone())\n  |                              ++++++++",
      "why_it_fails": "iter() yields &Row, so every field is behind a shared reference. Moving the String out would leave the original row half-valid while its owner still expects to drop it.",
      "fixed_code": "struct Row {\n    name: String,\n    active: bool,\n}\n\nfn active_names(rows: &[Row]) -> Vec<&str> {\n    rows.iter()\n        .filter(|row| row.active)\n        .map(|row| row.name.as_str())\n        .collect()\n}\n\nfn main() {\n    let rows = vec![\n        Row { name: String::from(\"ada\"), active: true },\n        Row { name: String::from(\"bo\"), active: false },\n    ];\n    println!(\"{:?}\", active_names(&rows));\n}",
      "drill_prompt": "Replace a for loop that pushes into a Vec with iter/filter/map/collect, and make the result Vec<&str>. Explain why it needs no clone.",
      "drill_hint": "Borrow each name with as_str(); the output borrows rows, so the Vec<&str> cannot outlive it. Return Vec<String> only if the caller needs ownership.",
      "level": "Intermediate"
    },
    {
      "stage": 4,
      "stage_title": "Traits & Generics",
      "track": "Type system",
      "id": "accept-into-return-concrete",
      "title": "Accept impl Into, Return Concrete",
      "duration_minutes": 11,
      "mental_model": "From and Into are one conversion seen from two sides: implement From<A> for B and Into<B> for A exists for free. A parameter typed impl Into<B> accepts A, B, and anything else that converts, without a second generic name.",
      "broken_code": "struct Celsius(f64);\n\nfn set_target(temp: Celsius) {\n    println!(\"target: {} C\", temp.0);\n}\n\nfn main() {\n    set_target(21.5);\n}",
      "compiler_error": "error[E0308]: mismatched types\n --> src/main.rs:8:16\n  |\n2 | fn set_target(temp: Celsius) {\n  |                    ------- expected due to this parameter type\n...\n8 |     set_target(21.5);\n  |                ^^^^ expected `Celsius`, found floating-point number\n  |\nhelp: try wrapping the expression in `Celsius`\n  |\n8 |     set_target(Celsius(21.5));\n  |                +++++++++++++++",
      "why_it_fails": "An f64 is not a Celsius. The newtype exists precisely to stop unit mix-ups, so the compiler will not silently reinterpret the value — you must state the conversion.",
      "fixed_code": "struct Celsius(f64);\n\nimpl From<f64> for Celsius {\n    fn from(value: f64) -> Self {\n        Self(value)\n    }\n}\n\nfn set_target(temp: impl Into<Celsius>) {\n    let temp = temp.into();\n    println!(\"target: {} C\", temp.0);\n}\n\nfn main() {\n    set_target(21.5);\n    set_target(Celsius(22.0));\n}",
      "drill_prompt": "Give struct Meters(f64) a From<f64> impl, then write a constructor that takes impl Into<Meters> and returns Meters.",
      "drill_hint": "fn new(m: impl Into<Meters>) -> Meters { m.into() }. Keep the field private so callers cannot mix metres and feet by accident.",
      "level": "Intermediate"
    },
    {
      "id": "bounded-impl-blocks",
      "stage": 4,
      "title": "Bounds Live on Impl Blocks",
      "duration_minutes": 14,
      "mental_model": "A bound on an impl block makes its methods available only when the type argument satisfies it. A method missing on one instantiation is the bound working, not a compiler mistake.",
      "broken_code": "use std::fmt::Display;\n\nstruct Wrapper<T> {\n    value: T,\n}\n\nimpl<T: Display> Wrapper<T> {\n    fn show(&self) -> String {\n        format!(\"{}\", self.value)\n    }\n}\n\nfn main() {\n    let numbers = Wrapper { value: vec![1, 2, 3] };\n    println!(\"{}\", numbers.show());\n}",
      "compiler_error": "error[E0599]: the method `show` exists for struct `Wrapper<Vec<{integer}>>`, but its trait bounds were not satisfied\n  --> src/main.rs:15:31\n   |\n3  | struct Wrapper<T> {\n   | ----------------- method `show` not found for this struct because it doesn't satisfy `Vec<{integer}>: Display`\n...\n15 |     println!(\"{}\", numbers.show());\n   |                               ^^^^ method cannot be called on `Wrapper<Vec<{integer}>>` due to unsatisfied trait bounds\n   |\n   = note: the following trait bounds were not satisfied:\n           `Vec<{integer}>: Display`",
      "why_it_fails": "Vec<i32> does not implement Display, so the Display-bounded impl block does not apply to Wrapper<Vec<i32>>. Debug is the trait Vec actually provides.",
      "fixed_code": "use std::fmt::{Debug, Display};\n\nstruct Wrapper<T> {\n    value: T,\n}\n\nimpl<T: Display> Wrapper<T> {\n    fn show(&self) -> String {\n        format!(\"{}\", self.value)\n    }\n}\n\nimpl<T: Debug> Wrapper<T> {\n    fn debug(&self) -> String {\n        format!(\"{:?}\", self.value)\n    }\n}\n\nfn main() {\n    let numbers = Wrapper { value: vec![1, 2, 3] };\n    println!(\"{}\", numbers.debug());\n}",
      "drill_prompt": "Write Wrapper<T> with one impl for T: Display and one for T: Debug, then call each with an i32 and a Vec<i32>. Note which combinations compile.",
      "drill_hint": "Two impl blocks with different bounds. Method lookup checks the receiver’s instantiation against each block; the compiler picks the applicable one.",
      "stage_title": "Traits & Generics",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "id": "trait-default-methods",
      "stage": 4,
      "title": "Default Methods Still Need Their Dependencies",
      "duration_minutes": 13,
      "mental_model": "A trait default method is real code that calls the required methods. Implementing the trait means satisfying the required items; defaults are inherited, not optional dependencies.",
      "broken_code": "trait Summary {\n    fn title(&self) -> String;\n\n    fn preview(&self) -> String {\n        format!(\"{}...\", self.title())\n    }\n}\n\nstruct Article {\n    title: String,\n}\n\nimpl Summary for Article {}\n\nfn main() {\n    let article = Article { title: String::from(\"Ownership\") };\n    println!(\"{}\", article.preview());\n}",
      "compiler_error": "error[E0046]: not all trait items implemented, missing: `title`\n --> src/main.rs:11:1\n   |\n3  |     fn title(&self) -> String;\n   |     --------------------------- `title` from trait\n...\n11 | impl Summary for Article {}\n   | ^^^^^^^^^^^^^^^^^^^^^^^^^^^ missing `title` in implementation",
      "why_it_fails": "preview has a body, but it calls title, which Article has not provided. The trait contract is incomplete, so the impl is rejected.",
      "fixed_code": "trait Summary {\n    fn title(&self) -> String;\n\n    fn preview(&self) -> String {\n        format!(\"{}...\", self.title())\n    }\n}\n\nstruct Article {\n    title: String,\n}\n\nimpl Summary for Article {\n    fn title(&self) -> String {\n        self.title.clone()\n    }\n}\n\nfn main() {\n    let article = Article { title: String::from(\"Ownership\") };\n    println!(\"{}\", article.preview());\n}",
      "drill_prompt": "Add a default method calling two required methods, implement only one, read the error, then implement both and call the default.",
      "drill_hint": "Required methods end in a semicolon; defaults have a body. E0046 lists every missing item; a default can call any method declared in the same trait.",
      "stage_title": "Traits & Generics",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "id": "custom-iterator",
      "stage": 4,
      "title": "Implementing Iterator Means Matching Its Signature",
      "duration_minutes": 16,
      "mental_model": "Iterator is a trait with one required method and one associated type. Implementing it gives map, filter, sum, and for-loop support for free, but the signature must match exactly.",
      "broken_code": "struct Countdown {\n    next: u32,\n}\n\nimpl Iterator for Countdown {\n    type Item = u32;\n\n    fn next(&mut self) -> u32 {\n        self.next -= 1;\n        self.next\n    }\n}\n\nfn main() {\n    let total: u32 = Countdown { next: 5 }.sum();\n    println!(\"{total}\");\n}",
      "compiler_error": "error[E0053]: method `next` has an incompatible type for trait\n --> src/main.rs:8:26\n  |\n5 | impl Iterator for Countdown {\n  |      -------- type in trait\n...\n8 |     fn next(&mut self) -> u32 {\n  |                          ^^^ expected `Option<u32>`, found `u32`\n  |\n  = note: expected signature `fn(&mut Countdown) -> Option<u32>`\n             found signature `fn(&mut Countdown) -> u32`",
      "why_it_fails": "next must signal exhaustion with Option; u32 has no value that means “done”. The trait signature is fixed, so the impl is rejected.",
      "fixed_code": "struct Countdown {\n    next: u32,\n}\n\nimpl Iterator for Countdown {\n    type Item = u32;\n\n    fn next(&mut self) -> Option<u32> {\n        if self.next == 0 {\n            None\n        } else {\n            self.next -= 1;\n            Some(self.next)\n        }\n    }\n}\n\nfn main() {\n    let total: u32 = Countdown { next: 5 }.sum();\n    println!(\"{total}\");\n}",
      "drill_prompt": "Implement Iterator for a Fibonacci struct with an Item and a next that stops after n values. Call take, sum, and collect on it.",
      "drill_hint": "Keep the state in the struct; next returns Option<Self::Item>. The blanket IntoIterator impl for Iterator makes for loops work without extra code.",
      "stage_title": "Traits & Generics",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "id": "dyn-iterator-item",
      "stage": 4,
      "title": "A Boxed Iterator Must Name Its Item",
      "duration_minutes": 15,
      "mental_model": "A trait object must specify its associated types because the vtable needs concrete signatures. Box<dyn Iterator> leaves Item unknown, so collect cannot infer the element type.",
      "broken_code": "fn collect_all(source: Box<dyn Iterator>) -> Vec<u32> {\n    source.collect()\n}\n\nfn main() {\n    let values = [1, 2, 3];\n    let doubled = values.iter().map(|value| value * 2);\n    println!(\"{:?}\", collect_all(Box::new(doubled)));\n}",
      "compiler_error": "error[E0191]: the value of the associated type `Item` (from trait `Iterator`) must be specified\n --> src/main.rs:1:38\n  |\n1 | fn collect_all(source: Box<dyn Iterator>) -> Vec<u32> {\n  |                                      ^^ help: specify the associated type: `Iterator<Item = Type>`",
      "why_it_fails": "Iterator has a type Item; a dyn Iterator without it has no element type, so the vtable signatures are incomplete. The compiler cannot infer Item from collect alone.",
      "fixed_code": "fn collect_all(source: Box<dyn Iterator<Item = u32>>) -> Vec<u32> {\n    source.collect()\n}\n\nfn main() {\n    let values = [1, 2, 3];\n    let doubled = values.iter().map(|value| value * 2);\n    println!(\"{:?}\", collect_all(Box::new(doubled)));\n}",
      "drill_prompt": "Return a boxed iterator of &str from a function, call it twice, and add the lifetime bound the compiler asks for.",
      "drill_hint": "Box<dyn Iterator<Item = u32>> for owned items; Box<dyn Iterator<Item = &'a str> + 'a> when the iterator borrows the input. The + 'a keeps the borrow relationship.",
      "stage_title": "Traits & Generics",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "id": "supertraits-are-required",
      "stage": 4,
      "title": "Supertraits Are Required, Not Inherited",
      "duration_minutes": 14,
      "mental_model": "A supertrait is a bound: implementing Named requires implementing Display too. Rust has no class inheritance; the supertrait promises a capability the impl must already have.",
      "broken_code": "use std::fmt::Display;\n\ntrait Named: Display {\n    fn name(&self) -> String;\n}\n\nstruct Item {\n    id: u32,\n}\n\nimpl Named for Item {\n    fn name(&self) -> String {\n        format!(\"item-{}\", self.id)\n    }\n}\n\nfn main() {\n    println!(\"{}\", Item { id: 7 }.name());\n}",
      "compiler_error": "error[E0277]: `Item` doesn't implement `std::fmt::Display`\n --> src/main.rs:11:6\n  |\n3  | trait Named: Display {\n   |              ------- required by this bound in `Named`\n...\n11 | impl Named for Item {\n   |      ^^^^^ `Item` cannot be formatted with the default formatter\n   |\nhelp: implement `std::fmt::Display` for `Item`",
      "why_it_fails": "Item implements Named without Display, so the supertrait bound is unsatisfied. The compiler rejects the impl now rather than leaving an unavailable method for later.",
      "fixed_code": "use std::fmt::{Display, Formatter, Result};\n\ntrait Named: Display {\n    fn name(&self) -> String;\n}\n\nstruct Item {\n    id: u32,\n}\n\nimpl Display for Item {\n    fn fmt(&self, f: &mut Formatter<'_>) -> Result {\n        write!(f, \"item-{}\", self.id)\n    }\n}\n\nimpl Named for Item {\n    fn name(&self) -> String {\n        format!(\"item-{}\", self.id)\n    }\n}\n\nfn main() {\n    println!(\"{}\", Item { id: 7 }.name());\n}",
      "drill_prompt": "Give a trait two supertraits, implement only one on a type, read the error, then implement both. Explain why the impl is rejected at definition time.",
      "drill_hint": "Implement Display and Debug before the subtrait, or add the missing impl. Supertrait methods are also callable through dyn Subtrait.",
      "stage_title": "Traits & Generics",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "id": "flat-map-needs-iterators",
      "stage": 4,
      "title": "flat_map Wants an Iterator, map Wants a Value",
      "duration_minutes": 13,
      "mental_model": "map is one-to-one: each item becomes one value. flat_map is one-to-many: each item becomes an iterator whose items are spliced in. Returning a number from flat_map leaves nothing to iterate.",
      "broken_code": "fn main() {\n    let values = vec![1, 2, 3];\n    let doubled: Vec<i32> = values\n        .iter()\n        .flat_map(|value| value * 2)\n        .collect();\n    println!(\"{doubled:?}\");\n}",
      "compiler_error": "error[E0277]: `{integer}` is not an iterator\n --> src/main.rs:5:19\n  |\n5 |         .flat_map(|value| value * 2)\n  |                   ^^^^^^^^^^^^^^^^^^ `{integer}` is not an iterator\n  |\n  = help: the trait `Iterator` is not implemented for `{integer}`\n  = note: you might want to use `map` instead of `flat_map`",
      "why_it_fails": "The closure returns i32, but flat_map expects an IntoIterator so it can splice several items per input. The compiler suggests map because the transform is one-to-one.",
      "fixed_code": "fn main() {\n    let values = vec![1, 2, 3];\n    let doubled: Vec<i32> = values\n        .iter()\n        .map(|value| value * 2)\n        .collect();\n    println!(\"{doubled:?}\");\n}",
      "drill_prompt": "Turn a Vec<Vec<i32>> into one flat Vec<i32>, then map each number to a two-element array with flat_map and compare the results.",
      "drill_hint": "flat_map(|v| v) flattens nested collections; flat_map(|n| [n, n]) duplicates. map is enough for scalar transforms.",
      "stage_title": "Traits & Generics",
      "track": "Type system",
      "level": "Intermediate"
    },
    {
      "stage": 5,
      "stage_title": "Smart Pointers & Interior Mutability",
      "track": "Runtime",
      "id": "box-breaks-the-infinite-size",
      "title": "Box Breaks the Infinite Size",
      "duration_minutes": 12,
      "mental_model": "Every value needs a size known at compile time. Box<T> is a fixed-size pointer with T on the heap, so a recursive enum becomes finite. This is the Rust equivalent of a unique_ptr member, with ownership checked.",
      "broken_code": "enum Expr {\n    Num(i64),\n    Add(Expr, Expr),\n}\n\nfn main() {\n    let sum = Expr::Add(Expr::Num(1), Expr::Num(2));\n    println!(\"{:?}\", std::mem::discriminant(&sum));\n}",
      "compiler_error": "error[E0072]: recursive type `Expr` has infinite size\n --> src/main.rs:1:1\n  |\n1 | enum Expr {\n  | ^^^^^^^^^ recursive type has infinite size\n2 |     Num(i64),\n3 |     Add(Expr, Expr),\n  |         ----     ---- recursive without indirection\n  |\nhelp: insert some indirection (e.g., a `Box`, `Rc`, or `&`) to break the cycle\n  |\n3 |     Add(Box<Expr>, Box<Expr>),\n  |         ++++     +  ++++     +",
      "why_it_fails": "Add(Expr, Expr) would need to contain itself, so its size would be infinite. The compiler cannot choose an allocation strategy for you; Box makes the child a pointer and the layout finite.",
      "fixed_code": "#[derive(Debug)]\nenum Expr {\n    Num(i64),\n    Add(Box<Expr>, Box<Expr>),\n    Neg(Box<Expr>),\n}\n\nimpl Expr {\n    fn eval(&self) -> i64 {\n        match self {\n            Expr::Num(n) => *n,\n            Expr::Add(a, b) => a.eval() + b.eval(),\n            Expr::Neg(a) => -a.eval(),\n        }\n    }\n}\n\nfn main() {\n    let expr = Expr::Add(\n        Box::new(Expr::Num(2)),\n        Box::new(Expr::Neg(Box::new(Expr::Num(5)))),\n    );\n    println!(\"{}\", expr.eval());\n}",
      "drill_prompt": "Add a Neg(Box<Expr>) variant and an eval(&self) -> i64 method to a three-variant expression enum.",
      "drill_hint": "match self and recurse on the boxed children; a Box<Expr> derefs to Expr, so a.eval() works directly. Use *n to copy the i64 out.",
      "level": "Advanced"
    },
    {
      "stage": 5,
      "stage_title": "Smart Pointers & Interior Mutability",
      "track": "Runtime",
      "id": "rc-shares-reads-not-writes",
      "title": "Rc Shares Reads, Not Writes",
      "duration_minutes": 13,
      "mental_model": "Rc<T> adds a non-atomic refcount beside the value, giving several owners of the same read-only data. It is for single-threaded sharing; Arc is the atomic counterpart. Neither provides mutation through the shared handle.",
      "broken_code": "use std::rc::Rc;\n\nfn main() {\n    let shared = Rc::new(vec![1, 2, 3]);\n    shared.push(4);\n    println!(\"{shared:?}\");\n}",
      "compiler_error": "error[E0596]: cannot borrow data in an `Rc` as mutable\n --> src/main.rs:5:5\n  |\n5 |     shared.push(4);\n  |     ^^^^^^ cannot borrow as mutable\n  |\n  = help: trait `DerefMut` is required to modify through a dereference,\n  but it is not implemented for `Rc<Vec<i32>>`\n  = help: consider using `Rc::get_mut` if there are no other copies,\n  or use interior mutability with `RefCell` or `Mutex`",
      "why_it_fails": "Rc hands out &T through Deref, never &mut T, because other owners may hold references at the same time. It cannot prove uniqueness, so mutation would break the aliasing rule.",
      "fixed_code": "use std::rc::Rc;\n\nfn main() {\n    let mut shared = Rc::new(vec![1, 2, 3]);\n\n    // Unique owner: mutable access is allowed.\n    if let Some(buffer) = Rc::get_mut(&mut shared) {\n        buffer.push(4);\n    }\n\n    let clone = Rc::clone(&shared);\n    let owners = Rc::strong_count(&shared);\n    println!(\"{owners} owners: {shared:?} {clone:?}\");\n}",
      "drill_prompt": "Build an Rc<String> and hand out three clones. Print Rc::strong_count after each clone and after each drop.",
      "drill_hint": "Counts go 1, 2, 3, 2, 1. Weak does not count toward strong_count, which is what decides when the value is freed.",
      "level": "Advanced"
    },
    {
      "stage": 5,
      "stage_title": "Smart Pointers & Interior Mutability",
      "track": "Runtime",
      "id": "interior-mutability-moves-the-check",
      "title": "Interior Mutability Moves the Check to Runtime",
      "duration_minutes": 15,
      "mental_model": "RefCell<T> keeps the same aliasing rule but enforces it with a runtime borrow flag: many borrow(), or one borrow_mut(), else panic. Cell<T> is the cheaper version for Copy types. Both let a &self method mutate its own state.",
      "broken_code": "struct Counter {\n    hits: u32,\n}\n\nimpl Counter {\n    fn bump(&self) {\n        self.hits += 1;\n    }\n}\n\nfn main() {\n    let counter = Counter { hits: 0 };\n    counter.bump();\n    println!(\"{}\", counter.hits);\n}",
      "compiler_error": "error[E0596]: cannot borrow `self.hits` as mutable, as it is behind a `&` reference\n --> src/main.rs:7:9\n  |\n6 |     fn bump(&self) {\n  |             ----- help: consider changing this to be a mutable reference: `&mut self`\n7 |         self.hits += 1;\n  |         ^^^^^^^^^ `self` is a `&` reference, so the data it refers to cannot be borrowed as mutable",
      "why_it_fails": "A &self method promises not to mutate through the reference. When a real &mut is impossible — shared ownership, caches, observer callbacks — interior mutability is the legal escape hatch, not a loophole in the promise.",
      "fixed_code": "use std::cell::RefCell;\n\nstruct Counter {\n    hits: RefCell<u32>,\n}\n\nimpl Counter {\n    fn bump(&self) {\n        *self.hits.borrow_mut() += 1;\n    }\n\n    fn read(&self) -> u32 {\n        *self.hits.borrow()\n    }\n}\n\nfn main() {\n    let counter = Counter { hits: RefCell::new(0) };\n    let a = &counter;\n    let b = &counter;\n    a.bump();\n    b.bump();\n    println!(\"{}\", a.read());\n}",
      "drill_prompt": "Give a struct a RefCell<Vec<String>> log and a &self method that appends. Call it from two shared references, then explain exactly when it would panic.",
      "drill_hint": "borrow_mut() twice in one scope panics with BorrowMutError. Drop the first guard, or scope it, before taking the second.",
      "level": "Advanced"
    },
    {
      "stage": 5,
      "stage_title": "Smart Pointers & Interior Mutability",
      "track": "Runtime",
      "id": "cow-borrow-until-you-must-own",
      "title": "Cow: Borrow Until You Must Own",
      "duration_minutes": 14,
      "mental_model": "Cow, short for clone-on-write, is either Borrowed(&str) or Owned(String). Read-only paths return the input untouched; only mutating paths allocate. The lifetime parameter keeps the borrow honest, so a Cow can never silently outlive its source.",
      "broken_code": "fn normalize(input: &str) -> &str {\n    let cleaned = input.replace(' ', \"-\");\n    &cleaned\n}\n\nfn main() {\n    println!(\"{}\", normalize(\"rust systems atlas\"));\n}",
      "compiler_error": "error[E0515]: cannot return value referencing local variable `cleaned`\n --> src/main.rs:3:5\n  |\n2 |     let cleaned = input.replace(' ', \"-\");\n  |         ------- `cleaned` is borrowed here\n3 |     &cleaned\n  |     ^^^^^^^^ returns a value referencing data owned by the current function\n  |\n  = help: consider returning `Cow<str>` instead of `&str`",
      "why_it_fails": "cleaned is a local String, dropped at the end of the call. A reference to it would dangle immediately, so the compiler refuses rather than letting you return a pointer into a dead stack frame.",
      "fixed_code": "use std::borrow::Cow;\n\nfn normalize(input: &str) -> Cow<'_, str> {\n    if input.contains(' ') {\n        Cow::Owned(input.replace(' ', \"-\"))\n    } else {\n        Cow::Borrowed(input)\n    }\n}\n\nfn main() {\n    let clean = \"atlas\";\n    let dirty = String::from(\"rust systems atlas\");\n\n    let a = normalize(clean);   // Borrowed: zero allocations\n    let b = normalize(&dirty);  // Owned: one allocation\n    println!(\"{a} / {b}\");\n}",
      "drill_prompt": "Write fn trim_or_own(s: &str) -> Cow<str> that borrows when there is nothing to trim. Count how many allocations happen across 1000 calls with clean input.",
      "drill_hint": "Compare s.trim().len() with s.len() first; allocate only in the else branch. Cow::to_mut() upgrades in place when you do need ownership.",
      "level": "Advanced"
    },
    {
      "id": "cell-requires-copy",
      "stage": 5,
      "title": "Cell Only Copies Copy Types Out",
      "duration_minutes": 15,
      "mental_model": "Cell is the cheapest interior mutability: get copies the value out and set replaces it, which only works for Copy types. RefCell adds a runtime borrow flag and handles owned data.",
      "broken_code": "use std::cell::Cell;\n\nstruct Counter {\n    label: Cell<String>,\n}\n\nfn main() {\n    let counter = Counter { label: Cell::new(String::from(\"hits\")) };\n    println!(\"{}\", counter.label.get());\n}",
      "compiler_error": "error[E0599]: the method `get` exists for struct `Cell<String>`, but its trait bounds were not satisfied\n --> src/main.rs:9:31\n  |\n3 | struct Counter {\n  |        ------- method `get` not found for this struct because it doesn't satisfy `String: Copy`\n...\n9 |     println!(\"{}\", counter.label.get());\n  |                                   ^^^ method cannot be called due to unsatisfied trait bounds\n  |\n  = note: the following trait bounds were not satisfied:\n          `String: Copy`",
      "why_it_fails": "Cell::get returns T by value. Moving a String out of shared state is not allowed, so get exists only for T: Copy.",
      "fixed_code": "use std::cell::Cell;\n\nstruct Counter {\n    hits: Cell<u32>,\n}\n\nimpl Counter {\n    fn bump(&self) {\n        self.hits.set(self.hits.get() + 1);\n    }\n}\n\nfn main() {\n    let counter = Counter { hits: Cell::new(0) };\n    counter.bump();\n    println!(\"{}\", counter.hits.get());\n}",
      "drill_prompt": "Use Cell<u32> for a counter and RefCell<Vec<String>> for a log, both mutated through &self. Compare the cost and the panic risk.",
      "drill_hint": "Cell: get/set, no borrow flag. RefCell: borrow/borrow_mut, panics on conflicting guards. Prefer Cell when the value is Copy.",
      "stage_title": "Smart Pointers & Interior Mutability",
      "track": "Runtime",
      "level": "Advanced"
    },
    {
      "id": "boxed-trait-objects",
      "stage": 5,
      "title": "Heterogeneous Collections Need Box<dyn Trait>",
      "duration_minutes": 15,
      "mental_model": "A trait object has a dynamic size, so it cannot be stored inline in a Vec. Box<dyn Trait> is a fat pointer of data plus vtable, with a fixed size.",
      "broken_code": "trait Handler {\n    fn handle(&self, input: &str) -> String;\n}\n\nfn run_all(handlers: Vec<dyn Handler>) {\n    for handler in handlers {\n        println!(\"{}\", handler.handle(\"ping\"));\n    }\n}\n\nfn main() {}",
      "compiler_error": "error[E0277]: the size for values of type `dyn Handler` cannot be known at compilation time\n --> src/main.rs:5:25\n  |\n5 | fn run_all(handlers: Vec<dyn Handler>) {\n  |                         ^^^^^^^^^^^ doesn't have a size known at compile-time\n  |\n  = help: the trait `Sized` is not implemented for `dyn Handler`\n  = note: required by an implicit `Sized` bound in the definition of `Vec`\nhelp: consider using `Vec<Box<dyn Handler>>`\n  |\n5 | fn run_all(handlers: Vec<Box<dyn Handler>>) {\n  |                         ++++           +",
      "why_it_fails": "Vec needs a statically sized element. dyn Handler has no size, so the element type is incomplete; Box supplies the indirection and gives every element the same size.",
      "fixed_code": "trait Handler {\n    fn handle(&self, input: &str) -> String;\n}\n\nstruct Echo;\n\nimpl Handler for Echo {\n    fn handle(&self, input: &str) -> String {\n        input.to_uppercase()\n    }\n}\n\nfn run_all(handlers: &[Box<dyn Handler>]) {\n    for handler in handlers {\n        println!(\"{}\", handler.handle(\"ping\"));\n    }\n}\n\nfn main() {\n    let handlers: Vec<Box<dyn Handler>> = vec![Box::new(Echo)];\n    run_all(&handlers);\n}",
      "drill_prompt": "Store three handlers with different state in one Vec, call them in a loop, then replace the Vec with a generic function and compare dispatch.",
      "drill_hint": "Vec<Box<dyn Handler>> for a heterogeneous collection; fn run<H: Handler>(handler: H) for one concrete type and static dispatch.",
      "stage_title": "Smart Pointers & Interior Mutability",
      "track": "Runtime",
      "level": "Advanced"
    },
    {
      "id": "weak-references",
      "stage": 5,
      "title": "Weak Does Not Keep the Value Alive",
      "duration_minutes": 16,
      "mental_model": "Weak keeps a non-owning link: it does not keep the allocation alive and cannot be dereferenced directly. upgrade returns Option<Rc<T>> because the target may already be dropped.",
      "broken_code": "use std::rc::{Rc, Weak};\n\nfn main() {\n    let parent = Rc::new(String::from(\"root\"));\n    let weak: Weak<String> = Rc::downgrade(&parent);\n    println!(\"{}\", weak.len());\n}",
      "compiler_error": "error[E0599]: no method named `len` found for struct `Weak<String>` in the current scope\n --> src/main.rs:6:27\n  |\n2 |     let weak: Weak<String> = Rc::downgrade(&parent);\n  |               ------------ the method `len` is available on `String`\n...\n6 |     println!(\"{}\", weak.len());\n  |                           ^^^ method not found in `Weak<String>`\n  |\n  = help: consider upgrading with `Weak::upgrade` first",
      "why_it_fails": "Weak has no Deref impl because the pointee may already be gone. Calling String::len needs a live Rc, which upgrade provides as an Option.",
      "fixed_code": "use std::rc::{Rc, Weak};\n\nfn main() {\n    let parent = Rc::new(String::from(\"root\"));\n    let weak: Weak<String> = Rc::downgrade(&parent);\n\n    if let Some(live) = weak.upgrade() {\n        println!(\"{} {}\", live.len(), Rc::strong_count(&parent));\n    }\n    drop(parent);\n\n    match weak.upgrade() {\n        Some(live) => println!(\"still {live}\"),\n        None => println!(\"parent is gone\"),\n    }\n}",
      "drill_prompt": "Build a parent Rc and a child holding Weak to it. Print the strong and weak counts, drop the parent, then upgrade the weak and handle None.",
      "drill_hint": "Rc::downgrade(&parent) creates the Weak; weak.upgrade() gives Option<Rc<_>>. strong_count and weak_count make the ownership graph visible.",
      "stage_title": "Smart Pointers & Interior Mutability",
      "track": "Runtime",
      "level": "Advanced"
    },
    {
      "id": "pin-and-unpin",
      "stage": 5,
      "title": "Pin Promises a Value Will Not Move",
      "duration_minutes": 18,
      "mental_model": "Pin promises a value will not move again, which self-referential futures rely on. Unpin is the opt-out for types that are safe to move; PhantomPinned opts a type in to immovability.",
      "broken_code": "use std::marker::PhantomPinned;\nuse std::pin::Pin;\n\nstruct SelfRef {\n    data: String,\n    _pin: PhantomPinned,\n}\n\nfn main() {\n    let mut value = SelfRef {\n        data: String::from(\"atlas\"),\n        _pin: PhantomPinned,\n    };\n    let pinned = Pin::new(&mut value);\n    println!(\"{}\", pinned.data);\n}",
      "compiler_error": "error[E0277]: `PhantomPinned` cannot be unpinned\n --> src/main.rs:14:18\n   |\n14 |     let pinned = Pin::new(&mut value);\n   |                  ^^^^^^^^ within `SelfRef`, the trait `Unpin` is not implemented for `PhantomPinned`\n   |\n   = note: consider using the `pin!` macro or `Box::pin` to pin to the heap\n   = note: required by a bound in `Pin::<&mut T>::new`",
      "why_it_fails": "PhantomPinned makes SelfRef !Unpin, so Pin::new cannot promise immovability on the stack. Box::pin allocates and pins in one step, or pin! pins a local for the scope.",
      "fixed_code": "use std::marker::PhantomPinned;\nuse std::pin::Pin;\n\nstruct SelfRef {\n    data: String,\n    _pin: PhantomPinned,\n}\n\nfn main() {\n    let value = Box::pin(SelfRef {\n        data: String::from(\"atlas\"),\n        _pin: PhantomPinned,\n    });\n    println!(\"{}\", value.data);\n}",
      "drill_prompt": "Add PhantomPinned to a struct, try Pin::new on the stack, then Box::pin it. Explain what Box::pin adds over Box::new.",
      "drill_hint": "Pin::new needs T: Unpin. Box::pin heap-allocates and pins; std::pin::pin! pins a local for the scope. Unpin is implemented by most ordinary types.",
      "stage_title": "Smart Pointers & Interior Mutability",
      "track": "Runtime",
      "level": "Advanced"
    },
    {
      "id": "arc-refcell-not-sync",
      "stage": 5,
      "title": "Arc Makes the Count Atomic, Not the Data",
      "duration_minutes": 16,
      "mental_model": "Arc<T> is Send + Sync only when T is Sync + Send. RefCell is Send but not Sync, so Arc<RefCell<_>> cannot cross threads; Mutex adds the synchronization that sharing needs.",
      "broken_code": "use std::cell::RefCell;\nuse std::sync::Arc;\n\nfn main() {\n    let shared = Arc::new(RefCell::new(0));\n    let worker = Arc::clone(&shared);\n\n    std::thread::spawn(move || {\n        *worker.borrow_mut() += 1;\n    }).join().unwrap();\n}",
      "compiler_error": "error[E0277]: `RefCell<i32>` cannot be shared between threads safely\n --> src/main.rs:8:24\n  |\n8 |     std::thread::spawn(move || {\n  |     ------------------ ^^^^^^^ within this closure, the trait `Sync` is not implemented for `RefCell<i32>`\n  |     |\n  |     required by a bound introduced by this call\n  |\n  = help: `RefCell<i32>` is not `Sync` because its borrow flag is a plain integer\n  = note: required because it appears within the type `Arc<RefCell<i32>>`\n  = note: `Arc<T>` is only `Send` when `T: Send + Sync`",
      "why_it_fails": "Arc makes the reference count atomic, not the pointee. Two threads borrowing the RefCell would race on its borrow flag, so the shared type is rejected before the thread starts.",
      "fixed_code": "use std::sync::{Arc, Mutex};\n\nfn main() {\n    let shared = Arc::new(Mutex::new(0));\n    let worker = Arc::clone(&shared);\n\n    std::thread::spawn(move || {\n        *worker.lock().unwrap() += 1;\n    }).join().unwrap();\n\n    println!(\"{}\", *shared.lock().unwrap());\n}",
      "drill_prompt": "Try Arc<Cell<u32>>, Arc<RefCell<u32>>, and Arc<Mutex<u32>> across a thread. Note which are Send and explain the difference in one sentence each.",
      "drill_hint": "Cell and RefCell are single-threaded interior mutability. Mutex<T> is Sync when T: Send, which is what Arc needs for a shared counter.",
      "stage_title": "Smart Pointers & Interior Mutability",
      "track": "Runtime",
      "level": "Advanced"
    },
    {
      "id": "newtypes-do-not-deref",
      "stage": 5,
      "title": "A Newtype Does Not Inherit Methods",
      "duration_minutes": 14,
      "mental_model": "A tuple struct is a distinct type, not an alias. Method calls do not reach the inner value until you implement Deref or write delegating methods; Deref is best reserved for smart-pointer-like wrappers.",
      "broken_code": "struct Meters(f64);\n\nfn main() {\n    let distance = Meters(3.0);\n    println!(\"{}\", distance.sqrt());\n}",
      "compiler_error": "error[E0599]: no method named `sqrt` found for struct `Meters` in the current scope\n --> src/main.rs:5:26\n  |\n2 | struct Meters(f64);\n  |        ------ method `sqrt` not found for this struct\n...\n5 |     println!(\"{}\", distance.sqrt());\n  |                          ^^^^ method not found in `Meters`\n  |\n  = note: the method `sqrt` exists on the type `f64`\nhelp: consider implementing `Deref` or adding a method to `Meters`",
      "why_it_fails": "Meters has no sqrt method and no Deref impl, so method lookup stops at the newtype. The inner f64 is private to the struct, so the newtype can preserve its unit invariant.",
      "fixed_code": "struct Meters(f64);\n\nimpl Meters {\n    fn sqrt(&self) -> Meters {\n        Meters(self.0.sqrt())\n    }\n}\n\nfn main() {\n    let distance = Meters(16.0);\n    println!(\"{}\", distance.sqrt().0);\n}",
      "drill_prompt": "Wrap a String in a Username newtype. Add a len method, then try calling is_empty without one. Decide whether Deref or explicit delegation is the better API.",
      "drill_hint": "Explicit methods document the allowed surface. Deref<Target = String> exposes every String method and makes the newtype behave like an alias, which usually defeats its invariant.",
      "stage_title": "Smart Pointers & Interior Mutability",
      "track": "Runtime",
      "level": "Advanced"
    },
    {
      "stage": 6,
      "stage_title": "Lifetimes & Concurrency",
      "track": "Runtime",
      "id": "lifetimes-name-borrow-relationships",
      "title": "Lifetimes Name Borrow Relationships",
      "duration_minutes": 14,
      "mental_model": "A lifetime parameter says how long a borrow must stay valid, not how long a value lives. Tying the output to the inputs lets the caller prove the data outlives the borrow. Elision is shorthand, not a different rule.",
      "broken_code": "fn longest(a: &str, b: &str) -> &str {\n    if a.len() >= b.len() { a } else { b }\n}\n\nfn main() {\n    println!(\"{}\", longest(\"ownership\", \"borrow\"));\n}",
      "compiler_error": "error[E0106]: missing lifetime specifier\n --> src/main.rs:1:36\n  |\n1 | fn longest(a: &str, b: &str) -> &str {\n  |               ----     ----     ^ expected named lifetime parameter\n  |\n  = help: this function's return type contains a borrowed value, but the signature does not say whether it is borrowed from `a` or `b`\nhelp: consider introducing a named lifetime parameter\n  |\n1 | fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {\n  |           ++++     ++          ++          ++",
      "why_it_fails": "Two input references give the return two possible sources. Elision can fill in a single input lifetime, but not a choice between two, so the compiler asks you to state the relationship.",
      "fixed_code": "fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {\n    if a.len() >= b.len() { a } else { b }\n}\n\nfn main() {\n    let left = String::from(\"ownership\");\n    let right = String::from(\"borrow\");\n    println!(\"{}\", longest(&left, &right));\n}",
      "drill_prompt": "Write fn first_word(text: &str) -> &str, then call it on a temporary String inside a block and keep the result after the block. The compiler should reject it.",
      "drill_hint": "text.split_whitespace().next().unwrap_or(\"\") borrows text. Bind the String to a name before calling, or return an owned String if it must outlive the source.",
      "level": "Advanced"
    },
    {
      "stage": 6,
      "stage_title": "Lifetimes & Concurrency",
      "track": "Runtime",
      "id": "structs-that-borrow-need-a-lifetime",
      "title": "Structs That Borrow Need a Lifetime",
      "duration_minutes": 15,
      "mental_model": "If a struct stores a reference, it must declare the borrow: struct S<'a> { field: &'a T }. The struct can never outlive the data it points at. This is why self-referential structs are hard: moving the owner can invalidate the reference.",
      "broken_code": "struct Parser {\n    input: &str,\n}\n\nimpl Parser {\n    fn first(&self) -> &str {\n        self.input.split_whitespace().next().unwrap_or(\"\")\n    }\n}\n\nfn main() {\n    let parser = Parser { input: \"move semantics\" };\n    println!(\"{}\", parser.first());\n}",
      "compiler_error": "error[E0106]: missing lifetime specifier\n --> src/main.rs:2:12\n  |\n1 | struct Parser {\n  |        ------ expected named lifetime parameter\n2 |     input: &str,\n  |            ^ expected named lifetime parameter\n  |\nhelp: consider introducing a named lifetime parameter\n  |\n1 | struct Parser<'a> {\n2 |     input: &'a str,\n  |             ++",
      "why_it_fails": "Without a lifetime parameter there is nothing to relate the field to at use sites, so rustc cannot check that the struct is dropped before the string it borrows. Every impl block must repeat the parameter.",
      "fixed_code": "struct Parser<'a> {\n    input: &'a str,\n}\n\nimpl<'a> Parser<'a> {\n    fn first(&self) -> &'a str {\n        self.input.split_whitespace().next().unwrap_or(\"\")\n    }\n}\n\nfn main() {\n    let text = String::from(\"move semantics\");\n    let parser = Parser { input: &text };\n    println!(\"{}\", parser.first());\n}",
      "drill_prompt": "Give Tokenizer<a> a &a str field and an impl<a> block with fn next_token(&mut self) -> Option<&a str>.",
      "drill_hint": "Return slices of self.input, which already has lifetime 'a, not of a local. The &mut self borrow lasts for the call; the returned slice does not borrow self.",
      "level": "Advanced"
    },
    {
      "stage": 6,
      "stage_title": "Lifetimes & Concurrency",
      "track": "Runtime",
      "id": "send-moves-sync-shares",
      "title": "Send Moves, Sync Shares",
      "duration_minutes": 16,
      "mental_model": "Send means a value can move to another thread. Sync means &T can be shared across threads. Rc is neither, because its refcount is a plain integer; Arc swaps in atomics. Mutex adds the exclusive access that sharing alone does not give.",
      "broken_code": "use std::rc::Rc;\n\nfn main() {\n    let shared = Rc::new(5);\n    let copy = Rc::clone(&shared);\n    std::thread::spawn(move || println!(\"{copy}\")).join().unwrap();\n}",
      "compiler_error": "error[E0277]: `Rc<i32>` cannot be sent between threads safely\n --> src/main.rs:6:24\n  |\n6 |     std::thread::spawn(move || println!(\"{copy}\")).join().unwrap();\n  |     ------------------ ^^^^^^^^^^^^^^^^^^^^^^^^^\n  |     |                  |\n  |     |                  within this `{closure@src/main.rs:6:24}`, the trait `Send` is not implemented for `Rc<i32>`\n  |     required by a bound introduced by this call\n  |\n  = help: the trait `Send` is not implemented for `Rc<i32>`\n  = note: required because it appears within the type `{closure@src/main.rs:6:24}`\n  = note: required by a bound in `spawn`\n  = note: `Rc` uses non-atomic reference counting; use `Arc` to share across threads",
      "why_it_fails": "Two threads cloning the same Rc could update the count non-atomically and free the allocation twice. Marking Rc !Send makes that data race impossible to write, not merely discouraged.",
      "fixed_code": "use std::sync::{Arc, Mutex};\n\nfn main() {\n    let shared = Arc::new(Mutex::new(vec![1, 2, 3]));\n    let mut handles = Vec::new();\n\n    for id in 0..2 {\n        let shared = Arc::clone(&shared);\n        handles.push(std::thread::spawn(move || {\n            shared.lock().unwrap().push(id);\n        }));\n    }\n\n    for handle in handles {\n        handle.join().unwrap();\n    }\n    println!(\"{:?}\", shared.lock().unwrap());\n}",
      "drill_prompt": "Move a Vec<String> into a spawned thread, do work, and return it through JoinHandle::join. Then wrap it in Arc<Mutex<_>> and mutate from two threads.",
      "drill_hint": "thread::spawn needs a static closure, so owned data or Arc only. Arc::clone per thread; lock().unwrap() gives the exclusive guard, dropped at the end of the statement.",
      "level": "Advanced"
    },
    {
      "stage": 6,
      "stage_title": "Lifetimes & Concurrency",
      "track": "Runtime",
      "id": "channels-move-messages",
      "title": "Channels Move Messages",
      "duration_minutes": 13,
      "mental_model": "mpsc is a multi-producer, single-consumer queue that transfers ownership of each message. The channel closes when every sender is dropped, which ends the receiver iterator. No shared memory, no lock, no aliasing question.",
      "broken_code": "use std::sync::mpsc;\nuse std::thread;\n\nfn main() {\n    let (tx, rx) = mpsc::channel();\n    thread::spawn(move || {\n        tx.send(1).unwrap();\n    });\n    tx.send(2).unwrap();\n    drop(tx);\n    for value in rx {\n        println!(\"{value}\");\n    }\n}",
      "compiler_error": "error[E0382]: borrow of moved value: `tx`\n --> src/main.rs:9:5\n  |\n6 |     thread::spawn(move || {\n  |                   ------- value moved into closure here\n7 |         tx.send(1).unwrap();\n  |         -- variable moved due to use in closure\n8 |     });\n9 |     tx.send(2).unwrap();\n  |     ^^ value borrowed here after move\n  |\n  = note: move occurs because `tx` has type `Sender<i32>`, which does not implement the `Copy` trait\nhelp: clone the value before moving it into the closure\n  |\n6 |     let worker_tx = tx.clone();\n7 |     thread::spawn(move || { worker_tx.send(1).unwrap(); });",
      "why_it_fails": "The closure takes tx by move, so the original binding is gone. Sending is a method on the sender, which is a handle to the queue; the handle must exist at the send site.",
      "fixed_code": "use std::sync::mpsc;\nuse std::thread;\n\nfn main() {\n    let (tx, rx) = mpsc::channel();\n    let worker_tx = tx.clone();\n\n    thread::spawn(move || {\n        worker_tx.send(1).unwrap();\n    });\n\n    tx.send(2).unwrap();\n    drop(tx); // only the worker's clone remains\n\n    for value in rx {\n        println!(\"{value}\");\n    }\n}",
      "drill_prompt": "Spawn four workers that each send their id, sum the ids on the main thread, and stop the loop by dropping every sender.",
      "drill_hint": "Clone the sender per worker and drop(tx) in main. for msg in rx ends only when all clones are gone; keep a clone alive and it blocks forever.",
      "level": "Advanced"
    },
    {
      "stage": 6,
      "stage_title": "Lifetimes & Concurrency",
      "track": "Runtime",
      "id": "futures-are-inert-until-polled",
      "title": "Futures Are Inert Until Polled",
      "duration_minutes": 18,
      "mental_model": "An async fn returns a lazy state machine implementing Future. Nothing runs until an executor polls it; .await yields to that executor instead of blocking the thread. The value you get back is a description of work, not the result.",
      "broken_code": "async fn fetch_id() -> u32 {\n    7\n}\n\nfn main() {\n    let id = fetch_id();\n    println!(\"{id}\");\n}",
      "compiler_error": "error[E0277]: `impl Future<Output = u32>` doesn't implement `std::fmt::Display`\n --> src/main.rs:7:15\n  |\n7 |     println!(\"{id}\");\n  |               ^^^^ `impl Future<Output = u32>` cannot be formatted with the default formatter\n  |\n  = help: the trait `std::fmt::Display` is not implemented for `impl Future<Output = u32>`\n  = note: this future is not executed; it must be awaited or polled by an executor\n  = help: consider using `.await` inside an async context, or block_on from an executor",
      "why_it_fails": "The future is a value describing work, not the u32. Printing it asks for Display on the state machine. Awaiting or block_on drives it to completion and gives you the output.",
      "fixed_code": "async fn fetch_id() -> u32 {\n    7\n}\n\nasync fn double_id() -> u32 {\n    fetch_id().await * 2\n}\n\nfn main() {\n    // requires futures = \"0.3\"; or use #[tokio::main]\n    let id = futures::executor::block_on(double_id());\n    println!(\"{id}\");\n}",
      "drill_prompt": "Write two async fns where one awaits the other, run the outer future with an executor, then remove the .await and explain the new type error.",
      "drill_hint": "futures::executor::block_on(outer()). Without .await, outer() returns impl Future and the multiply sees a future, not a u32.",
      "level": "Advanced"
    },
    {
      "id": "scoped-threads",
      "stage": 6,
      "title": "Scoped Threads Can Borrow Locals",
      "duration_minutes": 17,
      "mental_model": "thread::spawn demands ’static because the thread may outlive the caller. thread::scope creates a region where spawned threads must finish before the scope returns, which makes borrowing local data sound.",
      "broken_code": "fn main() {\n    let values = vec![1, 2, 3];\n    std::thread::spawn(|| {\n        println!(\"{}\", values.len());\n    }).join().unwrap();\n}",
      "compiler_error": "error[E0373]: closure may outlive the current function, but it borrows `values`, which is owned by the current function\n --> src/main.rs:3:24\n  |\n3 |     std::thread::spawn(|| {\n  |                        ^^ may outlive borrowed value `values`\n4 |         println!(\"{}\", values.len());\n  |                        ------ `values` is borrowed here\n  |\nnote: function requires argument type to outlive `'static`\n  |\n  = help: to force the closure to take ownership of `values` (and any other referenced variables), use the `move` keyword",
      "why_it_fails": "The closure borrows values, but spawn requires a ’static closure because the thread may outlive main. move would transfer ownership; scope keeps the borrow safe by joining before returning.",
      "fixed_code": "fn main() {\n    let values = vec![1, 2, 3];\n\n    std::thread::scope(|scope| {\n        scope.spawn(|| {\n            println!(\"{}\", values.len());\n        });\n    });\n\n    println!(\"{}\", values.len()); // borrow ended, values still owned\n}",
      "drill_prompt": "Spawn three scoped threads that each read a different slice of a local Vec, then print the Vec after the scope. Explain why no clone is needed.",
      "drill_hint": "thread::scope(|s| { s.spawn(|| ...); }); joins automatically at the end. Borrowed data is valid because the scope cannot outlive the function.",
      "stage_title": "Lifetimes & Concurrency",
      "track": "Runtime",
      "level": "Advanced"
    },
    {
      "id": "mutex-guard-not-send",
      "stage": 6,
      "title": "A MutexGuard Is Not Send",
      "duration_minutes": 16,
      "mental_model": "A MutexGuard is a borrow of the mutex, not a sendable value; it must be dropped on the thread that created it. Share the Arc, lock inside each thread, and never return the guard.",
      "broken_code": "use std::sync::Mutex;\n\nfn main() {\n    let counter = Mutex::new(0);\n    let guard = counter.lock().unwrap();\n\n    std::thread::spawn(move || {\n        println!(\"{}\", *guard);\n    }).join().unwrap();\n}",
      "compiler_error": "error[E0277]: `std::sync::MutexGuard<'_, i32>` cannot be sent between threads safely\n --> src/main.rs:7:24\n  |\n7 |     std::thread::spawn(move || {\n  |     ------------------ ^^^^^^^ within this closure, the trait `Send` is not implemented for `std::sync::MutexGuard<'_, i32>`\n  |     |\n  |     required by a bound introduced by this call\n  |\n  = help: the trait `Send` is not implemented for `std::sync::MutexGuard<'_, i32>`\n  = note: required because it appears within the type of the closure\n  = note: unlock must happen on the thread that locked",
      "why_it_fails": "Unlocking from a different thread is not allowed, so the guard is !Send. The Mutex protects the data, not permission to move the guard.",
      "fixed_code": "use std::sync::{Arc, Mutex};\n\nfn main() {\n    let counter = Arc::new(Mutex::new(0));\n    let worker = Arc::clone(&counter);\n\n    std::thread::spawn(move || {\n        *worker.lock().unwrap() += 1;\n    }).join().unwrap();\n\n    println!(\"{}\", *counter.lock().unwrap());\n}",
      "drill_prompt": "Increment an Arc<Mutex<u32>> from four threads, join, and assert the total. Then move a guard into a thread and explain the error.",
      "drill_hint": "Clone the Arc per thread; keep *worker.lock().unwrap() += 1; inside the closure. Never send or return the guard.",
      "stage_title": "Lifetimes & Concurrency",
      "track": "Runtime",
      "level": "Advanced"
    },
    {
      "id": "no-input-references",
      "stage": 6,
      "title": "No-Input References Must Be ’static",
      "duration_minutes": 15,
      "mental_model": "Lifetime elision needs an input to borrow from. With no parameters, a returned reference has no source, so the only borrowed answer is ’static; runtime-built text must be owned.",
      "broken_code": "fn label() -> &str {\n    let text = String::from(\"atlas\");\n    text.as_str()\n}\n\nfn main() {\n    println!(\"{}\", label());\n}",
      "compiler_error": "error[E0106]: missing lifetime specifier\n --> src/main.rs:1:19\n  |\n1 | fn label() -> &str {\n  |               ^ expected named lifetime parameter\n  |\n  = help: this function's return type contains a borrowed value, but there is no value for it to be borrowed from\nhelp: consider using the `'static` lifetime\n  |\n1 | fn label() -> &'static str {\n  |               +++++++",
      "why_it_fails": "label promises a reference but takes nothing that outlives the call. The local String dies at the return, so the reference would dangle; ’static is the only safe borrowed answer.",
      "fixed_code": "fn label() -> &'static str {\n    \"atlas\" // a literal lives for the whole program\n}\n\nfn owned_label() -> String {\n    String::from(\"atlas\") // runtime-built text must be owned\n}\n\nfn main() {\n    println!(\"{} {}\", label(), owned_label());\n}",
      "drill_prompt": "Write a function returning a &str constant, then one returning an owned String built at runtime. Call both and explain which can be stored indefinitely.",
      "drill_hint": "String literals are &’static str. Runtime-built text returns String, or borrows from a parameter with an explicit lifetime.",
      "stage_title": "Lifetimes & Concurrency",
      "track": "Runtime",
      "level": "Advanced"
    },
    {
      "id": "mutable-statics-need-unsafe",
      "stage": 6,
      "title": "Mutable Statics Are Unsafe by Definition",
      "duration_minutes": 16,
      "mental_model": "A static has one address for the whole program, so reads and writes from multiple threads are a data race unless synchronized. Rust marks static mut as unsafe; atomics or a Mutex make the access defined.",
      "broken_code": "static mut COUNTER: u32 = 0;\n\nfn main() {\n    COUNTER += 1;\n    println!(\"{COUNTER}\");\n}",
      "compiler_error": "error[E0133]: use of mutable static is unsafe and requires unsafe block\n --> src/main.rs:4:5\n  |\n4 |     COUNTER += 1;\n  |     ^^^^^^^^^^^^ use of mutable static\n  |\n  = note: mutable statics can be mutated by multiple threads: aliasing violations or data races will cause undefined behavior\n  = note: see https://doc.rust-lang.org/edition-guide/rust-2024/static-mut-references.html for more information",
      "why_it_fails": "Any thread can reach the static, and the compiler cannot prove the increment is synchronized. An unsafe block would silence the check, not remove the race.",
      "fixed_code": "use std::sync::atomic::{AtomicU32, Ordering};\n\nstatic COUNTER: AtomicU32 = AtomicU32::new(0);\n\nfn main() {\n    COUNTER.fetch_add(1, Ordering::Relaxed);\n    println!(\"{}\", COUNTER.load(Ordering::Relaxed));\n}",
      "drill_prompt": "Replace a static mut counter with AtomicU32, increment it from four scoped threads, and assert the total. Then explain why an unsafe block around static mut would still be wrong.",
      "drill_hint": "AtomicU32::new is const, so it works in a static. Relaxed is enough for a pure counter; use Acquire/Release when the counter publishes other data.",
      "stage_title": "Lifetimes & Concurrency",
      "track": "Runtime",
      "level": "Advanced"
    },
    {
      "id": "join-handle-moves",
      "stage": 6,
      "title": "Joining Consumes the Handle",
      "duration_minutes": 12,
      "mental_model": "JoinHandle is a one-shot owner of the thread’s result. join takes self, so a second join is a use-after-move; the thread has already been joined and its result consumed.",
      "broken_code": "fn main() {\n    let handle = std::thread::spawn(|| 7);\n    println!(\"{:?}\", handle.join().unwrap());\n    println!(\"{:?}\", handle.join().unwrap());\n}",
      "compiler_error": "error[E0382]: use of moved value: `handle`\n --> src/main.rs:4:22\n  |\n2 |     let handle = std::thread::spawn(|| 7);\n  |         ------ move occurs because `handle` has type `JoinHandle<i32>`,\n  |                which does not implement the `Copy` trait\n3 |     println!(\"{:?}\", handle.join().unwrap());\n  |                             ------ `handle` moved due to this method call\n4 |     println!(\"{:?}\", handle.join().unwrap());\n  |                      ^^^^^^ value used here after move\n  |\nnote: `JoinHandle::join` takes ownership of the receiver `self`",
      "why_it_fails": "join consumes the handle and returns the thread’s Result. Keeping the handle would imply the thread could be joined twice, which the API forbids.",
      "fixed_code": "fn main() {\n    let handle = std::thread::spawn(|| 7);\n    let value = handle.join().unwrap();\n    println!(\"{value} {value}\");\n}",
      "drill_prompt": "Spawn three threads, collect their handles in a Vec, then join each in a loop and sum the results.",
      "drill_hint": "Store handles, then for handle in handles { total += handle.join().unwrap(); }. join once per thread; the result is a value, not a reusable handle.",
      "stage_title": "Lifetimes & Concurrency",
      "track": "Runtime",
      "level": "Advanced"
    }
  ]
};
/*__FALLBACK_END__*/

(function () {
  'use strict';

  const STORAGE_KEY = 'rsa.progress.v1';
  const THEME_KEY = 'rsa.theme';
  const PLAYGROUND_URL = 'https://play.rust-lang.org/';

  const STATUS = [
    { key: 'todo', label: 'Not started' },
    { key: 'compiles', label: 'Compiles' },
    { key: 'explained', label: 'Can explain' },
  ];

  const STAGE_SHORT = {
    1: 'Values',
    2: 'Borrowing',
    3: 'Errors',
    4: 'Traits',
    5: 'Pointers',
    6: 'Concurrency',
  };

  const LEVEL_BY_STAGE = {
    1: 'Beginner', 2: 'Beginner',
    3: 'Intermediate', 4: 'Intermediate',
    5: 'Advanced', 6: 'Advanced',
  };

  const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  /* ---------- DOM ---------- */

  const el = {
    themeToggle: document.getElementById('theme-toggle'),
    mastheadStats: document.getElementById('masthead-stats'),
    stageGrid: document.getElementById('stage-grid'),
    sourceNote: document.getElementById('source-note'),
    masteredCount: document.getElementById('mastered-count'),
    explainedCount: document.getElementById('explained-count'),
    compilesCount: document.getElementById('compiles-count'),
    noteCount: document.getElementById('note-count'),
    lessonTotal: document.getElementById('lesson-total'),
    progressBar: document.getElementById('progress-bar'),
    progressFill: document.getElementById('progress-fill'),
    stageFilters: document.getElementById('stage-filters'),
    trackFilters: document.getElementById('track-filters'),
    search: document.getElementById('search'),
    searchClear: document.getElementById('search-clear'),
    masteryFilter: document.getElementById('mastery-filter'),
    levelFilter: document.getElementById('level-filter'),
    exportBtn: document.getElementById('export-btn'),
    resetBtn: document.getElementById('reset-btn'),
    resultLine: document.getElementById('result-line'),
    grid: document.getElementById('lesson-grid'),
    emptyState: document.getElementById('empty-state'),
    emptyReset: document.getElementById('empty-reset'),
    toast: document.getElementById('toast'),
    resetDialog: document.getElementById('reset-dialog'),
    curriculumSource: document.getElementById('curriculum-source'),
    footerVersion: document.getElementById('footer-version'),
  };

  /* ---------- State ---------- */

  let curriculum = null;
  let lessons = [];
  let stageList = [];
  let tracks = [];
  let lessonById = new Map();
  let cardEls = new Map();
  let haystacks = new Map();

  const filters = { query: '', stage: 'all', track: 'all', level: 'all', mastery: 'all' };

  let progress = loadProgress();
  let toastTimer = null;
  const noteTimers = new Map();

  /* ---------- Small helpers ---------- */

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
  }

  function escapeCode(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function statusOf(id) {
    const value = progress.status[id];
    return value === 1 || value === 2 ? value : 0;
  }

  function levelOf(lesson) {
    return lesson.level || LEVEL_BY_STAGE[lesson.stage] || 'Core';
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function showToast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.toast.classList.remove('is-visible'), 2800);
  }

  function errorCodeOf(text) {
    const match = /error\[(E\d{4})\]/.exec(text || '');
    return match ? match[1] : 'rustc';
  }

  function errorMarkup(text) {
    const escaped = escapeHtml(text || '');
    const newline = escaped.indexOf('\n');
    if (newline === -1) return '<span class="err-first">' + escaped + '</span>';
    return '<span class="err-first">' + escaped.slice(0, newline) + '</span>' + escaped.slice(newline);
  }

  /* ---------- Rust syntax highlighting ---------- */

  function highlightRust(source) {
    const text = escapeCode(source || '');
    const pattern = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*")|('(?:\\.|[^'\\\n])')|('(?:static|[A-Za-z_]\w*))|\b(fn|let|mut|pub|use|struct|enum|impl|trait|for|in|where|match|if|else|return|self|Self|crate|mod|const|static|async|await|move|ref|dyn|unsafe|extern|loop|while|break|continue|as|type|true|false|super)\b|\b([A-Z][A-Za-z0-9_]*)\b|\b(\d[\d_]*(?:\.\d+)?(?:[iuf](?:8|16|32|64|128|size))?)\b|\b([a-z_]\w*!)/g;

    let output = '';
    let lastIndex = 0;
    let match;

    while ((match = pattern.exec(text)) !== null) {
      if (match[0].length === 0) {
        pattern.lastIndex += 1;
        continue;
      }

      output += text.slice(lastIndex, match.index);

      let className = '';
      if (match[1]) className = 'tok-com';
      else if (match[2] || match[3]) className = 'tok-str';
      else if (match[4]) className = 'tok-life';
      else if (match[5]) className = 'tok-kw';
      else if (match[6]) className = 'tok-type';
      else if (match[7]) className = 'tok-num';
      else if (match[8]) className = 'tok-macro';

      output += className
        ? '<span class="' + className + '">' + match[0] + '</span>'
        : match[0];
      lastIndex = match.index + match[0].length;
    }

    output += text.slice(lastIndex);
    return output;
  }

  /* ---------- Persistence ---------- */

  function loadProgress() {
    const empty = { status: {}, notes: {} };
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return empty;

      const status = {};
      const notes = {};

      if (parsed.status && typeof parsed.status === 'object') {
        for (const [id, value] of Object.entries(parsed.status)) {
          const numeric = Number(value);
          if (numeric === 1 || numeric === 2) status[id] = numeric;
        }
      }

      if (parsed.notes && typeof parsed.notes === 'object') {
        for (const [id, value] of Object.entries(parsed.notes)) {
          if (typeof value === 'string' && value.trim() !== '') notes[id] = value;
        }
      }

      return { status, notes };
    } catch (error) {
      return empty;
    }
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        schema: 1,
        updated_at: new Date().toISOString(),
        status: progress.status,
        notes: progress.notes,
      }));
    } catch (error) {
      showToast('Could not save — browser storage is unavailable or full.');
    }
  }

  /* ---------- Curriculum loading ---------- */

  function isValidCurriculum(data) {
    if (!data || typeof data !== 'object') return false;
    const list = data.lessons;
    if (!Array.isArray(list) || list.length === 0) return false;

    const required = [
      'id', 'stage', 'stage_title', 'title', 'duration_minutes', 'mental_model',
      'broken_code', 'compiler_error', 'why_it_fails', 'fixed_code', 'drill_prompt',
    ];

    const ids = new Set();
    for (const lesson of list) {
      if (!lesson || typeof lesson !== 'object') return false;
      for (const key of required) {
        if (lesson[key] === undefined || lesson[key] === null || lesson[key] === '') return false;
      }
      if (typeof lesson.id !== 'string' || !/^[a-z0-9-]+$/.test(lesson.id)) return false;
      if (![1, 2, 3, 4, 5, 6].includes(lesson.stage)) return false;
      if (ids.has(lesson.id)) return false;
      ids.add(lesson.id);
    }
    return true;
  }

  async function loadCurriculum() {
    // Browsers block fetch() on file:// — skip straight to the built-in copy.
    if (window.location.protocol === 'file:') {
      return { data: FALLBACK_CURRICULUM, source: 'built-in', error: null };
    }

    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 5000);
      const response = await fetch('./curriculum.json', {
        cache: 'no-cache',
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      if (!response.ok) throw new Error('HTTP ' + response.status);
      const data = await response.json();
      if (!isValidCurriculum(data)) throw new Error('curriculum.json failed schema validation');
      return { data, source: 'json', error: null };
    } catch (error) {
      return { data: FALLBACK_CURRICULUM, source: 'built-in', error };
    }
  }

  /* ---------- Rendering ---------- */

  function chipMarkup(attribute, value, label, extraClass) {
    return '<button class="chip' + (extraClass ? ' ' + extraClass : '') + '" type="button" ' +
      attribute + '="' + escapeHtml(value) + '" aria-pressed="false">' + label + '</button>';
  }

  function buildFilterChips() {
    el.stageFilters.innerHTML = [
      '<button class="chip" type="button" data-stage="all" aria-pressed="true">All stages</button>',
      ...stageList.map((stage) => {
        const number = String(stage.stage).padStart(2, '0');
        const short = STAGE_SHORT[stage.stage] || stage.title;
        return chipMarkup(
          'data-stage',
          stage.stage,
          number + '<span class="chip-label">' + escapeHtml(short) + '</span>'
        );
      }),
    ].join('');

    el.trackFilters.innerHTML = [
      '<button class="chip" type="button" data-track="all" aria-pressed="true">All tracks</button>',
      ...tracks.map((track) => chipMarkup('data-track', track, escapeHtml(track))),
    ].join('');
  }

  function buildStageGrid() {
    el.stageGrid.innerHTML = stageList.map((stage) => {
      const number = String(stage.stage).padStart(2, '0');
      const level = stage.level
        ? `<span class="stage-level" data-level="${escapeHtml(stage.level)}">${escapeHtml(stage.level)}</span>`
        : '';
      return `
        <button class="stage-cell" type="button" data-stage-jump="${stage.stage}" aria-pressed="false"
          title="Filter to stage ${number}: ${escapeHtml(stage.title)}">
          <span class="stage-top"><span class="stage-num">Stage ${number}</span>${level}</span>
          <span class="stage-name">${escapeHtml(stage.title)}</span>
          <span class="stage-meter" aria-hidden="true"><i data-meter="${stage.stage}"></i></span>
          <span class="stage-count" data-stage-count="${stage.stage}">0 / 0 explained</span>
        </button>`;
    }).join('');
  }

  function cardMarkup(lesson) {
    const status = statusOf(lesson.id);
    const next = STATUS[(status + 1) % 3];
    const note = progress.notes[lesson.id] || '';
    const level = levelOf(lesson);
    const id = lesson.id;

    return `
      <article class="lesson" id="${id}" data-id="${id}" data-stage="${lesson.stage}" data-level="${escapeHtml(level)}" data-status="${status}"
        aria-labelledby="title-${id}">
        <header class="lesson-head">
          <div class="lesson-heading">
            <div class="lesson-meta">
              <span class="stage-badge">Stage ${lesson.stage} · ${escapeHtml(lesson.stage_title)}</span>
              <span class="meta-sep" aria-hidden="true">/</span>
              <span>${lesson.duration_minutes} min</span>
              <span class="meta-level"><span class="meta-sep" aria-hidden="true">/</span><span class="level-badge" data-level="${escapeHtml(level)}">${escapeHtml(level)}</span></span>
              <span class="meta-track"><span class="meta-sep" aria-hidden="true">/</span>${escapeHtml(lesson.track || 'Core')}</span>
            </div>
            <h2 id="title-${id}">
              <a href="#${id}">${escapeHtml(lesson.title)}<span class="permalink" aria-hidden="true">#</span></a>
            </h2>
          </div>
          <span class="status-pill" data-role="pill">${STATUS[status].label}</span>
        </header>

        <section class="mental-model" aria-label="Mental model">
          <h3 class="block-label">Mental model</h3>
          <p>${escapeHtml(lesson.mental_model)}</p>
        </section>

        <section class="friction" aria-label="Compiler friction and fix">
          <div class="friction-head">
            <h3 class="block-label">Compiler friction &amp; fix</h3>
            <span class="friction-hint">rustc · ${errorCodeOf(lesson.compiler_error)}</span>
          </div>

          <div class="friction-grid">
            <div class="code-col">
              <div class="code-head">
                <span class="code-title">Broken</span>
              </div>
              <pre class="code"><code>${highlightRust(lesson.broken_code)}</code></pre>

              <div class="error-callout">
                <p class="error-head"><span>rustc says</span><span>${errorCodeOf(lesson.compiler_error)}</span></p>
                <pre>${errorMarkup(lesson.compiler_error)}</pre>
              </div>

              <p class="why">${escapeHtml(lesson.why_it_fails)}</p>
            </div>

            <div class="code-col is-fixed">
              <div class="code-head">
                <span class="code-title">Fixed</span>
                <button class="btn btn-mini" type="button" data-action="copy" data-id="${id}">Copy</button>
              </div>
              <pre class="code"><code>${highlightRust(lesson.fixed_code)}</code></pre>
            </div>
          </div>
        </section>

        <section class="drill" aria-label="Constraint drill">
          <h3 class="block-label">Constraint drill</h3>
          <p>${escapeHtml(lesson.drill_prompt)}</p>
          <details>
            <summary>Self-check hint</summary>
            <p class="hint">${escapeHtml(lesson.drill_hint || 'Try the drill once before peeking. Write the signature first, then the body.')}</p>
          </details>
        </section>

        <div class="lesson-actions">
          <button class="btn mastery-btn" type="button" data-action="cycle" data-id="${id}" data-status="${status}"
            aria-label="Mastery: ${STATUS[status].label}. Activate to mark as ${next.label}.">
            <span class="mastery-dot" aria-hidden="true"></span>
            <span class="mastery-text">${STATUS[status].label}</span>
            <span class="mastery-next" aria-hidden="true">→ ${next.label}</span>
          </button>
          <button class="btn" type="button" data-action="copy" data-id="${id}">Copy fixed code</button>
          <a class="btn playground-link" href="${PLAYGROUND_URL}" target="_blank" rel="noopener noreferrer"
            data-action="playground" data-id="${id}">Rust Playground ↗</a>
        </div>

        <details class="note-details"${note ? ' open' : ''}>
          <summary>Learner note<span class="note-flag"${note ? '' : ' hidden'}> ●</span></summary>
          <div class="note-body">
            <label class="sr-only" for="note-${id}">Private note for ${escapeHtml(lesson.title)}</label>
            <textarea class="note-input" id="note-${id}" data-note-for="${id}" rows="3"
              placeholder="What tripped you up? What will you try first?">${escapeHtml(note)}</textarea>
            <div class="note-foot">
              <span>Saved only in this browser.</span>
              <span class="note-status" data-note-status="${id}" aria-live="polite"></span>
            </div>
          </div>
        </details>
      </article>`;
  }

  function renderCards() {
    el.grid.innerHTML = lessons.map(cardMarkup).join('');
    cardEls = new Map();
    for (const lesson of lessons) {
      const node = document.getElementById(lesson.id);
      if (node) cardEls.set(lesson.id, node);
    }
  }

  function syncChips() {
    for (const chip of el.stageFilters.querySelectorAll('[data-stage]')) {
      chip.setAttribute('aria-pressed', String(chip.dataset.stage === filters.stage));
    }
    for (const chip of el.trackFilters.querySelectorAll('[data-track]')) {
      chip.setAttribute('aria-pressed', String(chip.dataset.track === filters.track));
    }
    for (const cell of el.stageGrid.querySelectorAll('[data-stage-jump]')) {
      cell.setAttribute('aria-pressed', String(cell.dataset.stageJump === filters.stage));
    }
    if (el.masteryFilter.value !== filters.mastery) el.masteryFilter.value = filters.mastery;
    if (el.levelFilter && el.levelFilter.value !== filters.level) el.levelFilter.value = filters.level;
  }

  function updateSummary() {
    if (!lessons.length) return;

    let compiles = 0;
    let explained = 0;
    let notes = 0;
    const perStage = new Map(stageList.map((stage) => [stage.stage, { done: 0, total: 0 }]));

    for (const lesson of lessons) {
      const status = statusOf(lesson.id);
      if (status >= 1) compiles += 1;
      if (status >= 2) explained += 1;
      if ((progress.notes[lesson.id] || '').trim() !== '') notes += 1;
      const bucket = perStage.get(lesson.stage);
      if (bucket) {
        bucket.total += 1;
        if (status >= 2) bucket.done += 1;
      }
    }

    const total = lessons.length;
    el.masteredCount.textContent = String(explained);
    el.explainedCount.textContent = String(explained);
    el.compilesCount.textContent = String(compiles);
    el.noteCount.textContent = String(notes);
    el.lessonTotal.textContent = String(total);
    el.mastheadStats.textContent = `${total} lessons · ${stageList.length} stages · 3 levels`;

    const percent = total ? (explained / total) * 100 : 0;
    el.progressFill.style.width = percent.toFixed(2) + '%';
    el.progressBar.setAttribute('aria-valuemax', String(total));
    el.progressBar.setAttribute('aria-valuenow', String(explained));

    for (const [stage, bucket] of perStage) {
      const count = el.stageGrid.querySelector(`[data-stage-count="${stage}"]`);
      const meter = el.stageGrid.querySelector(`[data-meter="${stage}"]`);
      const button = el.stageGrid.querySelector(`[data-stage-jump="${stage}"]`);
      if (count) count.textContent = `${bucket.done} / ${bucket.total} explained`;
      if (meter) meter.style.width = bucket.total ? `${(bucket.done / bucket.total) * 100}%` : '0%';
      if (button) button.classList.toggle('is-complete', bucket.total > 0 && bucket.done === bucket.total);
    }
  }

  function matches(lesson) {
    if (filters.stage !== 'all' && String(lesson.stage) !== filters.stage) return false;
    if (filters.track !== 'all' && lesson.track !== filters.track) return false;
    if (filters.level !== 'all' && levelOf(lesson) !== filters.level) return false;
    if (filters.mastery !== 'all' && String(statusOf(lesson.id)) !== filters.mastery) return false;
    if (!filters.query) return true;

    const haystack = haystacks.get(lesson.id) || '';
    return filters.query.split(' ').every((token) => haystack.includes(token));
  }

  function applyFilters() {
    let visible = 0;
    for (const lesson of lessons) {
      const card = cardEls.get(lesson.id);
      if (!card) continue;
      const show = matches(lesson);
      card.hidden = !show;
      if (show) visible += 1;
    }

    el.resultLine.textContent = visible === lessons.length
      ? `Showing all ${lessons.length} lessons`
      : `Showing ${visible} of ${lessons.length} lessons`;
    el.emptyState.hidden = visible !== 0;
    syncChips();
  }

  function resetFilters() {
    filters.query = '';
    filters.stage = 'all';
    filters.track = 'all';
    filters.level = 'all';
    filters.mastery = 'all';
    el.search.value = '';
    el.searchClear.hidden = true;
    applyFilters();
  }

  function renderAll(data) {
    curriculum = data;
    lessons = data.lessons.slice();

    stageList = Array.isArray(data.meta && data.meta.stages)
      ? data.meta.stages.slice().sort((a, b) => a.stage - b.stage)
      : [];
    if (stageList.length === 0) {
      stageList = [...new Set(lessons.map((lesson) => lesson.stage))].sort((a, b) => a - b)
        .map((stage) => ({ stage, title: `Stage ${stage}` }));
    }

    tracks = Array.isArray(data.meta && data.meta.tracks) && data.meta.tracks.length
      ? data.meta.tracks.slice()
      : [...new Set(lessons.map((lesson) => lesson.track).filter(Boolean))];

    lessonById = new Map(lessons.map((lesson) => [lesson.id, lesson]));
    haystacks = new Map(lessons.map((lesson) => [
      lesson.id,
      [
        lesson.title,
        lesson.mental_model,
        lesson.compiler_error,
        lesson.drill_prompt,
        lesson.why_it_fails,
        lesson.broken_code,
        lesson.fixed_code,
        lesson.id,
        lesson.stage_title,
        lesson.track,
        levelOf(lesson),
      ].join('\n').toLowerCase(),
    ]));

    buildFilterChips();
    buildStageGrid();
    renderCards();
    updateSummary();
    applyFilters();
  }

  /* ---------- Actions ---------- */

  async function writeClipboard(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      /* fall through to the legacy path */
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.top = '-1000px';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      textarea.remove();
      return copied;
    } catch (error) {
      return false;
    }
  }

  async function copyFixed(id, button, silent) {
    const lesson = lessonById.get(id);
    if (!lesson) return;

    const copied = await writeClipboard(lesson.fixed_code);

    if (button) {
      const original = button.dataset.originalLabel || button.textContent;
      button.dataset.originalLabel = original;
      button.textContent = copied ? 'Copied ✓' : 'Copy failed';
      button.classList.toggle('is-copied', copied);
      window.clearTimeout(button._copyTimer);
      button._copyTimer = window.setTimeout(() => {
        button.textContent = original;
        button.classList.remove('is-copied');
      }, 1700);
    }

    if (copied) {
      showToast(silent
        ? 'Fix copied — paste it into the Playground tab.'
        : 'Fixed code copied to the clipboard.');
    } else {
      showToast('Clipboard blocked — select the code and copy it manually.');
    }
  }

  function cycleStatus(id) {
    const previous = statusOf(id);
    const next = (previous + 1) % 3;

    if (next === 0) delete progress.status[id];
    else progress.status[id] = next;
    saveProgress();

    const card = cardEls.get(id);
    if (card) {
      card.dataset.status = String(next);
      const pill = card.querySelector('[data-role="pill"]');
      if (pill) pill.textContent = STATUS[next].label;

      const button = card.querySelector('[data-action="cycle"]');
      if (button) {
        button.dataset.status = String(next);
        const label = button.querySelector('.mastery-text');
        const nextLabel = button.querySelector('.mastery-next');
        if (label) label.textContent = STATUS[next].label;
        if (nextLabel) nextLabel.textContent = '→ ' + STATUS[(next + 1) % 3].label;
        button.setAttribute(
          'aria-label',
          `Mastery: ${STATUS[next].label}. Activate to mark as ${STATUS[(next + 1) % 3].label}.`
        );
      }
    }

    updateSummary();
    if (filters.mastery !== 'all') applyFilters();

    showToast(
      next === 0 ? 'Marked as not started.'
        : next === 1 ? 'Marked as compiles — now explain it out loud.'
          : 'Marked as can explain.'
    );
  }

  function exportProgress() {
    if (!lessons.length) return;

    const compiles = lessons.filter((lesson) => statusOf(lesson.id) >= 1).length;
    const explained = lessons.filter((lesson) => statusOf(lesson.id) >= 2).length;
    const notes = lessons.filter((lesson) => (progress.notes[lesson.id] || '').trim() !== '').length;

    const payload = {
      app: 'Rust Systems Atlas',
      schema: 1,
      version: curriculum && curriculum.meta ? curriculum.meta.version : '1.1.0',
      exported_at: new Date().toISOString(),
      summary: {
        lessons: lessons.length,
        compiles,
        can_explain: explained,
        notes,
      },
      lessons: lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        stage: lesson.stage,
        stage_title: lesson.stage_title,
        track: lesson.track,
        level: levelOf(lesson),
        mastery: STATUS[statusOf(lesson.id)].key,
        note: progress.notes[lesson.id] || '',
      })),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rust-systems-atlas-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);

    showToast('Progress exported as JSON.');
  }

  function resetProgress() {
    progress = { status: {}, notes: {} };
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      /* storage may be unavailable; the in-memory reset still applies */
    }

    for (const timer of noteTimers.values()) window.clearTimeout(timer);
    noteTimers.clear();

    renderCards();
    updateSummary();
    applyFilters();
    showToast('All progress and notes cleared.');
  }

  /* ---------- Theme ---------- */

  function applyTheme(theme, persist) {
    const safeTheme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = safeTheme;

    const isLight = safeTheme === 'light';
    if (el.themeToggle) {
      el.themeToggle.setAttribute('aria-pressed', String(isLight));
      el.themeToggle.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
      el.themeToggle.setAttribute('title', isLight ? 'Switch to dark theme' : 'Switch to light theme');
    }

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isLight ? '#f5f1e8' : '#12100e');

    if (persist) {
      try {
        window.localStorage.setItem(THEME_KEY, safeTheme);
      } catch (error) {
        /* ignore */
      }
    }
  }

  /* ---------- Hash anchors ---------- */

  function focusHash() {
    if (!window.location.hash || window.location.hash.length < 2) return;

    let id;
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch (error) {
      return;
    }

    const card = cardEls.get(id);
    if (!card) return;

    if (card.hidden) resetFilters();

    window.requestAnimationFrame(() => {
      card.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      card.classList.remove('is-target');
      // Force a reflow so the animation replays on repeated hash visits.
      void card.offsetWidth;
      card.classList.add('is-target');
      window.setTimeout(() => card.classList.remove('is-target'), 2600);
    });
  }

  /* ---------- Events ---------- */

  function wireEvents() {
    el.themeToggle.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      applyTheme(next, true);
    });

    let searchTimer = null;
    el.search.addEventListener('input', () => {
      el.searchClear.hidden = el.search.value.length === 0;
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => {
        filters.query = el.search.value.trim().toLowerCase().replace(/\s+/g, ' ');
        applyFilters();
      }, 70);
    });

    el.searchClear.addEventListener('click', () => {
      el.search.value = '';
      el.searchClear.hidden = true;
      filters.query = '';
      applyFilters();
      el.search.focus();
    });

    el.stageFilters.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-stage]');
      if (!chip) return;
      filters.stage = chip.dataset.stage;
      applyFilters();
    });

    el.trackFilters.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-track]');
      if (!chip) return;
      filters.track = chip.dataset.track;
      applyFilters();
    });

    el.masteryFilter.addEventListener('change', () => {
      filters.mastery = el.masteryFilter.value;
      applyFilters();
    });

    if (el.levelFilter) {
      el.levelFilter.addEventListener('change', () => {
        filters.level = el.levelFilter.value;
        applyFilters();
      });
    }

    el.stageGrid.addEventListener('click', (event) => {
      const cell = event.target.closest('[data-stage-jump]');
      if (!cell) return;
      filters.stage = filters.stage === cell.dataset.stageJump ? 'all' : cell.dataset.stageJump;
      applyFilters();
      el.grid.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
    });

    el.grid.addEventListener('click', (event) => {
      const actionEl = event.target.closest('[data-action]');
      if (!actionEl) return;
      const id = actionEl.dataset.id;
      const action = actionEl.dataset.action;

      if (action === 'cycle') {
        event.preventDefault();
        cycleStatus(id);
      } else if (action === 'copy') {
        event.preventDefault();
        copyFixed(id, actionEl, false);
      } else if (action === 'playground') {
        // The anchor opens the tab in the user gesture; copy afterwards.
        copyFixed(id, null, true);
      }
    });

    el.grid.addEventListener('input', (event) => {
      const input = event.target.closest('[data-note-for]');
      if (!input) return;

      const id = input.dataset.noteFor;
      progress.notes[id] = input.value;

      const details = input.closest('.note-details');
      const statusEl = details ? details.querySelector('[data-note-status]') : null;
      if (statusEl) statusEl.textContent = 'Saving…';

      window.clearTimeout(noteTimers.get(id));
      noteTimers.set(id, window.setTimeout(() => {
        if ((progress.notes[id] || '').trim() === '') delete progress.notes[id];
        saveProgress();
        updateSummary();
        const flag = details ? details.querySelector('.note-flag') : null;
        if (flag) flag.hidden = (progress.notes[id] || '').trim() === '';
        if (statusEl) {
          statusEl.textContent = 'Saved';
          window.clearTimeout(statusEl._timer);
          statusEl._timer = window.setTimeout(() => { statusEl.textContent = ''; }, 1500);
        }
      }, 400));
    });

    el.grid.addEventListener('focusout', (event) => {
      const input = event.target.closest('[data-note-for]');
      if (!input) return;
      const id = input.dataset.noteFor;
      window.clearTimeout(noteTimers.get(id));
      if ((progress.notes[id] || '').trim() === '') delete progress.notes[id];
      saveProgress();
      updateSummary();
    });

    el.emptyReset.addEventListener('click', resetFilters);
    el.exportBtn.addEventListener('click', exportProgress);

    el.resetBtn.addEventListener('click', () => {
      el.resetDialog.returnValue = '';
      if (typeof el.resetDialog.showModal === 'function') {
        el.resetDialog.showModal();
      } else if (window.confirm('Reset all mastery marks and notes for every lesson? This cannot be undone.')) {
        resetProgress();
      }
    });

    el.resetDialog.addEventListener('close', () => {
      if (el.resetDialog.returnValue === 'confirm') resetProgress();
    });

    el.resetDialog.addEventListener('cancel', () => {
      el.resetDialog.returnValue = 'cancel';
    });

    window.addEventListener('hashchange', focusHash);

    document.addEventListener('keydown', (event) => {
      const target = event.target;
      const typing = target instanceof HTMLElement && (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      );

      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        el.search.focus();
        el.search.select();
      }

      if (event.key === 'Escape' && document.activeElement === el.search) {
        if (el.search.value) {
          el.search.value = '';
          el.searchClear.hidden = true;
          filters.query = '';
          applyFilters();
        }
        el.search.blur();
      }
    });
  }

  /* ---------- Boot ---------- */

  function updateSourceLabels(source) {
    if (!curriculum || !curriculum.meta) return;

    if (el.footerVersion) el.footerVersion.textContent = 'v' + curriculum.meta.version;

    if (el.curriculumSource) {
      el.curriculumSource.textContent = source === 'json'
        ? `Curriculum: curriculum.json · ${lessons.length} lessons · v${curriculum.meta.version}`
        : `Curriculum: built-in copy · ${lessons.length} lessons · v${curriculum.meta.version}`;
    }

    if (el.sourceNote) {
      if (source === 'built-in') {
        el.sourceNote.hidden = false;
        el.sourceNote.textContent = window.location.protocol === 'file:'
          ? 'Opened directly from disk, so the built-in curriculum is active (browsers block local fetch). Everything else works normally.'
          : 'curriculum.json could not be fetched, so the built-in copy is active. Serve this folder over HTTP for the canonical dataset.';
      } else {
        el.sourceNote.hidden = true;
      }
    }
  }

  async function init() {
    applyTheme(document.documentElement.dataset.theme || 'dark', false);
    wireEvents();

    // Paint the inline copy immediately: the page is usable before the fetch
    // resolves, and on file:// where fetch() is blocked entirely.
    const fallbackValid = isValidCurriculum(FALLBACK_CURRICULUM);
    if (fallbackValid) {
      renderAll(FALLBACK_CURRICULUM);
      window.setTimeout(focusHash, 60);
    }

    const loaded = await loadCurriculum();

    if (!isValidCurriculum(loaded.data)) {
      if (!fallbackValid) {
        el.resultLine.textContent = 'Could not load the curriculum — check that curriculum.json is present.';
      }
      return;
    }

    if (JSON.stringify(loaded.data) !== JSON.stringify(FALLBACK_CURRICULUM)) {
      renderAll(loaded.data);
      updateSourceLabels(loaded.source);
      window.setTimeout(focusHash, 60);
    } else {
      updateSourceLabels(loaded.source);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
