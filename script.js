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
    "subtitle": "Ownership, aliasing, and concurrency for programmers who already know how memory works.",
    "version": "1.0.0",
    "updated": "2026-11-28",
    "stages": [
      {
        "stage": 1,
        "title": "Values, Moves & Slices",
        "track": "Foundations",
        "blurb": "What a value is, where its bytes live, and what assignment actually does."
      },
      {
        "stage": 2,
        "title": "Borrowing & Aliasing",
        "track": "Foundations",
        "blurb": "One writer or many readers: the rule that replaces the C++ footgun."
      },
      {
        "stage": 3,
        "title": "Enums, Matching & Result",
        "track": "Type system",
        "blurb": "Absence and failure as types, not sentinel values."
      },
      {
        "stage": 4,
        "title": "Traits & Generics",
        "track": "Type system",
        "blurb": "Static dispatch, object safety, and pipelines that compile to a loop."
      },
      {
        "stage": 5,
        "title": "Smart Pointers & Interior Mutability",
        "track": "Runtime",
        "blurb": "Heap indirection and the legal ways to mutate through shared references."
      },
      {
        "stage": 6,
        "title": "Lifetimes & Concurrency",
        "track": "Runtime",
        "blurb": "Naming borrows, and moving data across threads without a data race."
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
      "drill_hint": "Take &str instead of String. &String coerces at the call site, and a string literal already fits."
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
      "drill_hint": "Copy requires Clone as a supertrait. Keep #[derive(Copy, Clone)] on Point and only #[derive(Clone)] on Payload."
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
      "drill_hint": "&str covers all three through deref coercion. If you want the generic form, use impl AsRef<str> and call text.as_ref()."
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
      "drill_hint": "Guard xs.len() < 2, then return &xs[1..xs.len() - 1]. Both &vec and &array coerce to &[u8] at the call site."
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
      "drill_hint": "Use v.split_at_mut(1) and take the head from the first slice and the tail from the second. The split proves the ranges do not overlap."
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
      "drill_hint": "Copy the element first for Copy types. For owned data, print or compute before the mutation, or use std::mem::take when you really need to move the whole buffer."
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
      "drill_hint": "entry() takes the exclusive borrow once and returns &mut V directly, so there is no shared borrow left to conflict with the insert."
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
      "drill_hint": "Iterate with iter_mut() and mutate through the element: for x in v.iter_mut() { if *x % 2 == 0 { *x *= 2; } }. The container is never reallocated."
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
      "drill_hint": "name.and_then(|n| n.chars().next()).map(|c| c.to_ascii_uppercase()).unwrap_or('?') keeps it to one expression."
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
      "drill_hint": "Do not add _ =>. Use the errors as a to-do list; reserve the wildcard for genuinely open enums such as a non-exhaustive FFI enum."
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
      "drill_hint": "let p: u16 = s.parse().map_err(|e| format!(\"bad port: {e}\"))?; then early-return Err for zero. The final Ok(p) closes the channel."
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
      "drill_hint": "One From impl per source type is all ? needs. In a larger crate this is the boilerplate thiserror exists to generate."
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
      "drill_hint": "fn largest<T: Shape + Named>(items: &[T]) -> &T, or the where-clause form. Multiple bounds are additive; method resolution sees all of them."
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
      "drill_hint": "Any generic method or one returning Self breaks object safety. The Sized bound excludes the method from the vtable, so dyn remains legal."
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
      "drill_hint": "Borrow each name with as_str(); the output borrows rows, so the Vec<&str> cannot outlive it. Return Vec<String> only if the caller needs ownership."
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
      "drill_hint": "fn new(m: impl Into<Meters>) -> Meters { m.into() }. Keep the field private so callers cannot mix metres and feet by accident."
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
      "drill_hint": "match self and recurse on the boxed children; a Box<Expr> derefs to Expr, so a.eval() works directly. Use *n to copy the i64 out."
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
      "drill_hint": "Counts go 1, 2, 3, 2, 1. Weak does not count toward strong_count, which is what decides when the value is freed."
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
      "drill_hint": "borrow_mut() twice in one scope panics with BorrowMutError. Drop the first guard, or scope it, before taking the second."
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
      "drill_hint": "Compare s.trim().len() with s.len() first; allocate only in the else branch. Cow::to_mut() upgrades in place when you do need ownership."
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
      "drill_hint": "text.split_whitespace().next().unwrap_or(\"\") borrows text. Bind the String to a name before calling, or return an owned String if it must outlive the source."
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
      "drill_hint": "Return slices of self.input, which already has lifetime 'a, not of a local. The &mut self borrow lasts for the call; the returned slice does not borrow self."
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
      "drill_hint": "thread::spawn needs a static closure, so owned data or Arc only. Arc::clone per thread; lock().unwrap() gives the exclusive guard, dropped at the end of the statement."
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
      "drill_hint": "Clone the sender per worker and drop(tx) in main. for msg in rx ends only when all clones are gone; keep a clone alive and it blocks forever."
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
      "drill_hint": "futures::executor::block_on(outer()). Without .await, outer() returns impl Future and the multiply sees a future, not a u32."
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

  const filters = { query: '', stage: 'all', track: 'all', mastery: 'all' };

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
      return `
        <button class="stage-cell" type="button" data-stage-jump="${stage.stage}" aria-pressed="false"
          title="Filter to stage ${number}: ${escapeHtml(stage.title)}">
          <span class="stage-num">Stage ${number}</span>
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
    const id = lesson.id;

    return `
      <article class="lesson" id="${id}" data-id="${id}" data-stage="${lesson.stage}" data-status="${status}"
        aria-labelledby="title-${id}">
        <header class="lesson-head">
          <div class="lesson-heading">
            <div class="lesson-meta">
              <span class="stage-badge">Stage ${lesson.stage} · ${escapeHtml(lesson.stage_title)}</span>
              <span class="meta-sep" aria-hidden="true">/</span>
              <span>${lesson.duration_minutes} min</span>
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
    el.mastheadStats.textContent = `${total} lessons · ${stageList.length} stages · no syntax tour`;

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
      version: curriculum && curriculum.meta ? curriculum.meta.version : '1.0.0',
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
