/**
 * Tree-sitter grammar for Wip, after docs/grammar.md.
 *
 * Line breaks end statements, fields, variants and arms where the language
 * says they do: the external scanner in src/scanner.c emits
 * a `_terminator` at a line break wherever the grammar could end one there,
 * and never before `else`, which continues the line above. Inside `( )` and
 * `[ ]` nothing can end there, so a line break is only space.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = {
  assign: 1,
  lend: 2,
  range: 3,
  or: 4,
  and: 5,
  equality: 6,
  comparison: 7,
  bit_or: 8,
  bit_xor: 9,
  bit_and: 10,
  shift: 11,
  additive: 12,
  multiplicative: 13,
  cast: 14,
  unary: 15,
  postfix: 16,
  path: 17,
};

/** `rule`, separated by commas, with a trailing comma allowed. */
function commaSep(rule) {
  return optional(seq(rule, repeat(seq(',', rule)), optional(',')));
}

/** The words the lexer keeps, which name a field where only a field's name
 * can stand. */
const KEYWORDS = [
  'as', 'assert', 'become', 'break', 'continue', 'defer', 'do', 'dyn', 'else',
  'enum', 'extern', 'false', 'fn', 'for', 'if', 'impl', 'import', 'in',
  'interface', 'is', 'lend', 'let', 'match', 'move', 'null', 'own', 'pub',
  'return', 'self', 'static', 'struct', 'then', 'true', 'type', 'val', 'var',
  'when', 'while', 'yield',
];

function commaSep1(rule) {
  return seq(rule, repeat(seq(',', rule)), optional(','));
}

module.exports = grammar({
  name: 'wip',

  // `_error_sentinel` is never used by a rule: it is valid only while the
  // parser recovers from an error, which is how the scanner tells.
  // `text_block_content` is a text block's text up to a `\\` or its
  // closing `"""`, which a rule cannot say.
  externals: $ => [$._terminator, $._error_sentinel, $.text_block_content],

  extras: $ => [/\s/, $.comment],

  word: $ => $.identifier,

  supertypes: $ => [$._expression, $._type, $._pattern, $._statement],

  conflicts: $ => [
    // A line break after a signature: the end of a declaration with no
    // body, or the line before the signature's `requires`, which the next
    // token decides.
    [$.function_declaration],
    // `f<i64>(x)`, or `i < n` (R7).
    [$._expression, $.generic_expression],
    // `(x) => …` or `(x)`: a lambda's parameter, or an expression.
    [$._expression, $.lambda_parameter],
    // `a::b<T>` or `a::b < x` (R7).
    [$.scoped_identifier, $.generic_segment],
    // `x.m<T>(…)` or `x.m < y` (R7).
    [$.field_expression],
    // `Some(x)`: a name bound, or a variant taken apart; the checker knows.
    [$.identifier_pattern, $.variant_pattern],
    [$.identifier_pattern, $.binder],
    // `pub var fn` or `pub var fn: bool`: a method, or a field a keyword
    // names; the `:` after says.
    [$.receiver, $.field_declaration],
    [$.variant_pattern],
    // `implicit val x = …`, or an expression that starts with a name: the
    // `val` after it says.
    [$.val_statement, $._expression],
    // `f() {` or `row {`: a list in braces after the call, or a block
    // after it: a condition's, or a statement of its own; what follows the
    // `}` says.
    [$.call_expression],
    [$._expression, $.braced_call],
  ],

  rules: {
    source_file: $ => seq(
      optional($._separators),
      repeat(seq($._item, optional($._separators))),
    ),

    _separators: $ => repeat1(choice(';', $._terminator)),

    // ---- Items -------------------------------------------------------

    _item: $ => choice(
      $.package_declaration,
      $.import_declaration,
      $.function_declaration,
      $.struct_declaration,
      $.enum_declaration,
      $.interface_declaration,
      $.extend_block,
      $.extern_block,
      $.val_declaration,
      $.type_alias,
      $.assert_item,
    ),

    // An assert at the top level, checked while the program is compiled.
    assert_item: $ => seq(
      repeat($.annotation),
      $.assert_expression,
    ),

    annotation: $ => seq(
      '@',
      field('name', $.identifier),
      optional(seq('(', commaSep($.annotation_argument), ')')),
    ),

    annotation_argument: $ => seq(
      optional(seq(field('name', $.identifier), '=')),
      field('value', choice($.integer, $.string, $.boolean, $.identifier)),
    ),

    // `pub`, everyone's; `package`, its package's modules'. A word only
    // here, so a program may still name something `package`.
    visibility: _ => choice('pub', 'package'),


    // `package game` in a package.wip.
    package_declaration: $ => seq(
      repeat($.annotation),
      'package',
      field('name', $.identifier),
    ),

    // The path is written out rather than a rule of its own, so that the
    // token after a `::` decides: a name continues it, `{` names items.
    import_declaration: $ => seq(
      repeat($.annotation),
      'import',
      field('path', $.identifier),
      repeat(seq('::', field('path', $.identifier))),
      optional(choice(
        seq('as', field('alias', $.identifier)),
        seq('::', '{', commaSep($.import_item), '}'),
      )),
    ),

    import_item: $ => seq(
      choice($.identifier, $.self),
      optional(seq('as', field('alias', $.identifier))),
    ),

    val_declaration: $ => seq(
      repeat($.annotation),
      optional($.visibility),
      'val',
      field('name', $.identifier),
      optional(seq(':', field('type', $._type))),
      '=',
      field('value', $._expression),
    ),

    type_alias: $ => seq(
      repeat($.annotation),
      optional($.visibility),
      'type',
      field('name', $._type_identifier),
      optional(field('type_parameters', $.type_parameters)),
      '=',
      field('type', $._type),
    ),

    function_declaration: $ => seq(
      repeat($.annotation),
      optional($.visibility),
      optional(field('receiver', $.receiver)),
      'fn',
      field('name', $.identifier),
      optional(field('type_parameters', $.type_parameters)),
      field('parameters', $.parameters),
      optional(field('second_list', $.second_list)),
      optional(seq(
        ':',
        field('return_type', $._type),
        // `as Split`: the name of the generator a function that yields
        // answers.
        optional(seq('as', field('generator', $._type_identifier))),
        optional(field('lends_from', $.lends_from)),
      )),
      optional(field('keeps', $.keeps)),
      // A call leaves the receiver holding no view. A word only here.
      optional('empties'),
      // What every call requires: each may begin a line of its own.
      repeat(seq(
        optional($._terminator),
        field('requires', $.requires_clause),
      )),
      optional(seq('=', field('body', $._expression))),
    ),

    // What a result borrows: `from a, self.ast`. A word only here.
    lends_from: $ => prec.right(seq('from', commaSep1($.lend_path))),

    // What a call may keep of its arguments, the receiver as `self`:
    // `keeps self, value`. A word only here.
    keeps: $ => prec.right(seq('keeps', commaSep1(choice($.self, $.identifier)))),

    lend_path: $ => seq(
      choice($.self, $.identifier),
      repeat(seq('.', field('field', $.identifier))),
    ),

    receiver: _ => choice('var', 'move', 'static', 'lend'),

    parameters: $ => seq('(', commaSep(choice($.parameter, $.variadic)), ')'),

    variadic: _ => '...',

    // `fn column(gap: i64)(children: Vec<Node>)`: the one parameter a call
    // gives in braces after its parentheses, `column(gap: 8) { … }`.
    second_list: $ => seq('(', $.parameter, optional(','), ')'),

    // `implicit rng: &var Sampler`: a call that leaves it out fills it from
    // the implicit of its name. `implicit` is a word only here and before
    // `val` or `var`, and a name anywhere else — a parameter may be called
    // `implicit` — so it is read as a name before the parameter's, which
    // the highlights mark where it says `implicit`.
    parameter: $ => seq(
      optional(field('modifier', alias($.identifier, $.modifier))),
      optional('var'),
      // A variant's field may be named by a keyword, as a struct's may.
      field('name', choice($.identifier, $._keyword_field)),
      ':',
      field('type', $._type),
      optional(seq('=', field('default', $._expression))),
    ),

    type_parameters: $ => seq('<', commaSep1(choice($.type_parameter, $.length_parameter)), '>'),

    // `T: Ord + Hash`, and `K = T`, a default naming the parameters
    // before it; `type Item`, an interface's, which each implementation
    // decides.
    type_parameter: $ => seq(
      optional('type'),
      field('name', $._type_identifier),
      optional(seq(':', $.constraint, repeat(seq('+', $.constraint)))),
      optional(seq('=', field('default', $._type))),
    ),

    // `val N`: a length, an `i64` known where the program compiles, which
    // stands where an array's length may; `val N = 16`, with a default.
    length_parameter: $ => seq(
      'val',
      field('name', $._type_identifier),
      optional(seq('=', field('default', choice($.integer, $._type)))),
    ),

    // An interface is named as a type is: `Area`, or another module's by
    // its path, `shapes::Area`.
    constraint: $ => seq($._interface_name, optional($.type_arguments)),

    _interface_name: $ => choice($._type_identifier, $.scoped_type_identifier),

    struct_declaration: $ => seq(
      repeat($.annotation),
      optional($.visibility),
      optional(choice('extern', 'view')),
      choice('struct', 'union'),
      field('name', $._type_identifier),
      optional(field('type_parameters', $.type_parameters)),
      // A struct with no fields is its name alone: `struct Csv`.
      optional(field('body', $.declaration_list)),
    ),

    // `view enum`: its variants may borrow.
    enum_declaration: $ => seq(
      repeat($.annotation),
      optional($.visibility),
      optional('view'),
      'enum',
      field('name', $._type_identifier),
      optional(field('type_parameters', $.type_parameters)),
      field('body', $.enum_variant_list),
    ),

    /// `{ … }` of fields, methods and constants, separated by line breaks or
    /// commas.
    declaration_list: $ => seq(
      '{',
      optional($._list_separators),
      repeat(seq(
        choice($.field_declaration, $.function_declaration, $.val_declaration),
        optional($._list_separators),
      )),
      '}',
    ),

    enum_variant_list: $ => seq(
      '{',
      optional($._list_separators),
      repeat(seq(
        choice($.enum_variant, $.function_declaration, $.val_declaration),
        optional($._list_separators),
      )),
      '}',
    ),

    _list_separators: $ => repeat1(choice(',', ';', $._terminator)),

    // `@align(16) lightDir: Vec3`: a field may carry annotations.
    field_declaration: $ => seq(
      repeat($.annotation),
      // A field reads at one level and writes at one: `pub package var`.
      optional(seq($.visibility, optional(alias('package', $.visibility)), optional('var'))),
      // `package: bool`: a field of that name, where the `:` after says so.
      field('name', choice($._field_name, alias('package', $.field_identifier))),
      ':',
      field('type', $._type),
      optional(seq('=', field('default', $._expression))),
    ),

    enum_variant: $ => seq(
      field('name', $.identifier),
      optional(field('fields', $.parameters)),
    ),

    interface_declaration: $ => seq(
      repeat($.annotation),
      optional($.visibility),
      'interface',
      field('name', $._type_identifier),
      optional(field('type_parameters', $.type_parameters)),
      field('body', $.declaration_list),
    ),

    // `extend Type: Interface { … }`, `extend [T: Ord] { … }`,
    // `extend own<T: Clone> { … }`, and `extend i8, i16: Hash { … }`, one
    // block for several types.
    extend_block: $ => seq(
      repeat($.annotation),
      'extend',
      field('type', choice(
        seq($.scoped_type_identifier, optional($.type_parameters)),
        seq($._type_identifier, optional($.type_parameters)),
        seq('[', $.type_parameter, optional(seq(';', field('length', $._type_identifier))), ']'),
        seq('own', $.type_parameters),
      )),
      repeat(seq(',', field('type', choice($.scoped_type_identifier, $._type_identifier)))),
      optional(seq(':', field('interface', $._interface_name), optional($.type_arguments))),
      field('body', $.declaration_list),
    ),

    extern_block: $ => seq(
      repeat($.annotation),
      'extern',
      field('abi', $.string),
      field('body', $.extern_item_list),
    ),

    extern_item_list: $ => seq(
      '{',
      optional($._list_separators),
      repeat(seq(
        choice(
          $.function_declaration,
          $.extern_type,
          $.extern_variable,
          $.struct_declaration,
        ),
        optional($._list_separators),
      )),
      '}',
    ),

    extern_type: $ => seq(
      repeat($.annotation),
      optional($.visibility),
      'type',
      field('name', $._type_identifier),
    ),

    extern_variable: $ => seq(
      repeat($.annotation),
      optional($.visibility),
      choice('val', 'var'),
      field('name', $.identifier),
      ':',
      field('type', $._type),
    ),

    // ---- Types -------------------------------------------------------

    _type: $ => choice(
      $._type_identifier,
      $.scoped_type_identifier,
      $.generic_type,
      alias($._pointer_type, $.generic_type),
      $.pointer_type,
      $.reference_type,
      $.own_type,
      $.array_type,
      $.slice_type,
      $.dyn_type,
      $.function_type,
      $.tuple_type,
    ),

    scoped_type_identifier: $ => seq(
      $.identifier,
      repeat1(seq('::', $.identifier)),
    ),

    generic_type: $ => prec(1, seq(
      field('type', choice($._type_identifier, $.scoped_type_identifier)),
      field('type_arguments', $.type_arguments),
    )),

    // A number among them is a length parameter's: `InlineVec<u8, 256>`.
    type_arguments: $ => seq('<', commaSep1(choice($._type, $.integer)), '>'),

    reference_type: $ => prec.right(seq('&', optional('var'), field('type', $._type))),

    // `ptr<var T>`: a C pointer C writes through.
    pointer_type: $ => seq(
      field('type', alias('ptr', $.type_identifier)),
      '<',
      'var',
      field('pointee', $._type),
      '>',
    ),

    // `own<var (...) => R>`: an owned closure that changes what it captured.
    own_type: $ => seq('own', '<', optional('var'), $._type, '>'),

    array_type: $ => seq('[', field('element', $._type), ';', field('length', choice($.integer, $.identifier)), ']'),

    slice_type: $ => seq('[', field('element', $._type), ']'),

    dyn_type: $ => prec.right(seq('dyn', $._interface_name, optional($.type_arguments))),

    // `lend (s: &S) => &T` is both halves of a function that lends a place.
    function_type: $ => prec.right(seq(
      optional('lend'),
      '(',
      commaSep($.parameter),
      ')',
      '=>',
      field('return_type', $._type),
    )),

    tuple_type: $ => seq('(', $._type, repeat1(seq(',', $._type)), optional(','), ')'),

    // ---- Statements --------------------------------------------------

    block: $ => seq(
      '{',
      optional($._separators),
      repeat(seq($._statement, optional($._separators))),
      '}',
    ),

    _statement: $ => choice(
      $.val_statement,
      $.guard_statement,
      $.defer_statement,
      $.return_statement,
      $.become_statement,
      $.yield_statement,
      $.while_statement,
      $.for_statement,
      $.break_statement,
      $.continue_statement,
      $.expression_statement,
    ),

    val_statement: $ => seq(
      optional(field('modifier', alias($.identifier, $.modifier))),
      choice('val', 'var'),
      field('name', $.identifier),
      optional(seq(':', field('type', $._type))),
      '=',
      field('value', $._expression),
    ),

    // A pattern after `val` or `var` starts with `.` or a path, or is a
    // tuple or a slice, or is alternatives: a bare name is a `val`
    // (grammar §2). One that can fail has an `else`, which takes a block,
    // or one expression or jump as a `then` branch does.
    guard_statement: $ => prec(1, seq(
      choice('val', 'var'),
      field('pattern', choice($.tuple_pattern, $.variant_pattern, $.slice_pattern, $.or_pattern)),
      '=',
      field('value', $._expression),
      optional(seq('else', field('else', choice($.block, $._then_branch)))),
    )),

    defer_statement: $ => seq('defer', $._expression),

    return_statement: $ => prec.right(seq('return', optional($._expression))),

    // `become f(x)`: a call that takes the function's frame.
    become_statement: $ => seq('become', $._expression),

    // `yield value`: to the list being built, or to
    // whoever asks a generator.
    yield_statement: $ => seq('yield', $._expression),

    label: $ => seq($.identifier, ':'),

    while_statement: $ => seq(
      optional($.label),
      'while',
      field('condition', $._expression),
      $._loop_body,
    ),

    // A loop's body: statements in braces, or one statement after `do` —
    // what a `then` branch takes; the checker refuses the rest.
    _loop_body: $ => choice(
      field('body', $.block),
      seq('do', field('body', $._then_branch)),
    ),

    // Where a statement stands, a `for` is one; where a value stands, it
    // is a generator.
    for_statement: $ => prec(1, seq(
      optional($.label),
      'for',
      field('pattern', $._pattern),
      'in',
      field('value', $._expression),
      $._loop_body,
    )),

    break_statement: $ => prec.right(seq('break', optional($.identifier))),

    continue_statement: $ => prec.right(seq('continue', optional($.identifier))),

    expression_statement: $ => $._expression,

    // ---- Expressions -------------------------------------------------

    _expression: $ => choice(
      $.identifier,
      $.self,
      $.integer,
      $.float,
      $.string,
      $.char,
      $.byte,
      $.boolean,
      $.null,
      $.scoped_identifier,
      $.generic_expression,
      $.variant_expression,
      $.array_expression,
      $.tuple_expression,
      $.parenthesized_expression,
      $.lambda_expression,
      $.call_expression,
      $.braced_call,
      $.field_expression,
      $.index_expression,
      $.try_expression,
      $.unary_expression,
      $.binary_expression,
      $.range_expression,
      $.cast_expression,
      $.is_expression,
      $.assignment_expression,
      $.compound_assignment_expression,
      $.lend_expression,
      $.if_expression,
      $.match_expression,
      $.when_expression,
      $.assert_expression,
      $.block,
      // A loop where a value stands: a generator.
      $.for_element,
    ),

    scoped_identifier: $ => prec(PREC.path, seq(
      $.identifier,
      repeat1(seq('::', choice($.identifier, $.generic_segment))),
    )),

    generic_segment: $ => seq($.identifier, $.type_arguments),

    // `f<i64>`, `Vec<i64>::new` (grammar.md R7).
    generic_expression: $ => prec.dynamic(-1, seq(
      field('name', $.identifier),
      field('type_arguments', $.type_arguments),
      repeat(seq('::', $.identifier)),
    )),

    // `.Some`, the expected enum's variant.
    variant_expression: $ => seq('.', field('name', $.identifier)),

    array_expression: $ => seq(
      '[',
      optional(choice(
        seq($._expression, ';', field('count', $._expression)),
        // A `for` among them is a loop that yields.
        commaSep1($._expression),
      )),
      ']',
    ),

    // `for x in xs { … }` where a value stands: among a list literal's
    // elements, or a generator.
    for_element: $ => seq(
      'for',
      field('pattern', $._pattern),
      'in',
      field('value', $._expression),
      $._loop_body,
    ),

    tuple_expression: $ => seq('(', $._expression, repeat1(seq(',', $._expression)), optional(','), ')'),

    parenthesized_expression: $ => seq('(', $._expression, ')'),

    lambda_expression: $ => prec.right(PREC.assign, seq(
      '(',
      commaSep($.lambda_parameter),
      ')',
      optional(seq(':', field('return_type', $._type))),
      '=>',
      field('body', $._expression),
    )),

    lambda_parameter: $ => seq($.identifier, optional(seq(':', $._type))),

    // A list in braces may follow the `)` on its line, given to the
    // parameter of the function's second list: `column(gap: 8) { … }`.
    call_expression: $ => prec(PREC.postfix, seq(
      field('function', $._expression),
      field('arguments', $.arguments),
      optional(prec.dynamic(1, field('list', choice($.trailing_list, $.braced_lambda)))),
    )),

    // `row { … }`: a call of a name or a path given nothing but the list
    // in braces after it. In a statement it is one call, not a name and a
    // block; in a condition, whose `{` begins its block (grammar.md R1),
    // it is a reading that ends where no block follows, which every
    // program a condition reads so has.
    braced_call: $ => prec.dynamic(1, seq(
      field('function', choice($.identifier, $.scoped_identifier, $.generic_expression)),
      field('list', choice($.trailing_list, $.braced_lambda)),
    )),

    // The list after a call: a list literal's elements, one a line, or
    // `,` between two on one, and `val` lines that name a value for the
    // elements below them.
    trailing_list: $ => seq(
      '{',
      optional($._element_separators),
      repeat(seq(choice($._expression, $.val_statement), optional($._element_separators))),
      '}',
    ),

    _element_separators: $ => repeat1(choice(',', $._terminator)),

    // `{ (held) =>`: a lambda whose head ends the brace's line, and whose
    // body is the rest of the braces, a block's statements. On one line,
    // `{ (held) => held.wake() }` is a list of one lambda, which this
    // reading gives way to.
    braced_lambda: $ => prec.dynamic(-1, seq(
      '{',
      optional('own'),
      '(',
      commaSep($.lambda_parameter),
      ')',
      optional(seq(':', field('return_type', $._type))),
      '=>',
      optional($._separators),
      repeat(seq($._statement, optional($._separators))),
      '}',
    )),

    // A call whose callee names a struct builds it, `..base` last giving
    // the fields it does not name.
    arguments: $ => seq(
      '(',
      commaSep(choice($._expression, $.named_argument, $.rest_argument)),
      ')',
    ),

    rest_argument: $ => seq('..', $._expression),

    // `name: value`, or `name:` alone before a `,` or the `)`, whose value
    // is the variable of that name.
    named_argument: $ => seq(
      field('name', choice($.identifier, $._keyword_field)),
      ':',
      optional(field('value', $._expression)),
    ),

    // `x.decode<T>(…)`: a method's type arguments, which win where the
    // tokens can be read either way, as the compiler reads them (grammar.md R7).
    field_expression: $ => prec(PREC.postfix, seq(
      field('value', $._expression),
      '.',
      choice(
        field('field', choice($._field_name, $.integer)),
        seq(
          field('field', $._field_name),
          prec.dynamic(1, field('type_arguments', $.type_arguments)),
        ),
      ),
    )),

    index_expression: $ => prec(PREC.postfix, seq(
      $._expression,
      '[',
      choice(
        // `xs[i]`, and `xs[lo..hi]`, whose range is an expression.
        $._expression,
        // A range open at either end, or both.
        seq('..', optional($._expression)),
        seq($._expression, '..'),
        // `xs[..=hi]` takes `hi` too, so it needs one.
        seq('..=', $._expression),
      ),
      ']',
    )),

    try_expression: $ => prec(PREC.postfix, seq($._expression, '?')),

    // `own for x in xs { … }` is `own` before a loop that yields: a list
    // of what it yields.
    unary_expression: $ => prec(PREC.unary, seq(
      field('operator', choice('-', '!', '&', 'move', 'own')),
      field('operand', $._expression),
    )),

    binary_expression: $ => {
      const table = [
        [PREC.or, '||'],
        [PREC.and, '&&'],
        [PREC.equality, choice('==', '!=')],
        [PREC.comparison, choice('<', '<=', '>', '>=')],
        [PREC.bit_or, '|'],
        [PREC.bit_xor, '^'],
        [PREC.bit_and, '&'],
        // One token here, though Wip's lexer has none: Tree-sitter lexes
        // by what may come next, so `own<own<i64>>` still ends in two `>`.
        [PREC.shift, choice('<<', '>>')],
        [PREC.additive, choice('+', '-', '+%', '-%')],
        [PREC.multiplicative, choice('*', '/', '%', '*%')],
      ];
      return choice(...table.map(([p, op]) => prec.left(p, seq(
        field('left', $._expression),
        field('operator', op),
        field('right', $._expression),
      ))));
    },

    // `lo..hi` and `lo..=hi`, a range as a value; also what a `for`
    // counts and a slice takes.
    range_expression: $ => prec.left(PREC.range, seq(
      field('start', $._expression),
      field('operator', choice('..', '..=')),
      field('end', $._expression),
    )),

    // `as%` keeps the low bits.
    cast_expression: $ => prec.left(PREC.cast, seq(
      field('value', $._expression),
      choice('as', 'as%'),
      field('type', $._cast_type),
    )),

    // The type after `as` takes no type arguments, so `x as i64 < y`
    // compares (R7); only `ptr` takes them there, `p as ptr<u8>`.
    _cast_type: $ => choice(
      $._type_identifier,
      $.scoped_type_identifier,
      alias($._pointer_type, $.generic_type),
      $.pointer_type,
      $.reference_type,
      $.own_type,
      $.array_type,
      $.slice_type,
      $.dyn_type,
      $.function_type,
      $.tuple_type,
    ),

    _pointer_type: $ => seq(
      field('type', alias('ptr', $.type_identifier)),
      field('type_arguments', $.type_arguments),
    ),

    // `value is pattern`, and `value !is pattern`, written together.
    is_expression: $ => prec.left(PREC.comparison, seq(
      field('value', $._expression),
      choice('is', '!is'),
      field('pattern', $._pattern),
    )),

    assignment_expression: $ => prec.right(PREC.assign, seq(
      field('left', $._expression),
      '=',
      field('right', $._expression),
    )),

    compound_assignment_expression: $ => prec.right(PREC.assign, seq(
      field('left', $._expression),
      field('operator', choice(
        '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=',
        '+%=', '-%=', '*%=',
      )),
      field('right', $._expression),
    )),

    lend_expression: $ => prec.right(PREC.lend, seq('lend', $._expression)),

    // `if c { … } else { … }`, `if c then a else b`, or each branch in its
    // own form: one expression, a jump or a `yield` after `then` or `else`, a block in
    // braces. A block is an expression, so an `else` takes either.
    if_expression: $ => prec.right(seq(
      'if',
      field('condition', $._expression),
      choice(
        field('consequence', $.block),
        seq('then', field('consequence', $._then_branch)),
      ),
      optional(seq('else', field('alternative', $._then_branch))),
    )),

    _then_branch: $ => choice(
      $._expression,
      $.return_statement,
      $.become_statement,
      $.break_statement,
      $.continue_statement,
      $.yield_statement,
    ),

    match_expression: $ => seq(
      'match',
      field('value', $._expression),
      field('body', $.match_block),
    ),

    match_block: $ => seq(
      '{',
      optional($._list_separators),
      repeat(seq($.match_arm, optional($._list_separators))),
      '}',
    ),

    // An arm's value may be a jump, which ends the function or the loop, or
    // a `yield`.
    match_arm: $ => prec.right(seq(
      field('pattern', $._pattern),
      optional(seq('if', field('guard', $._expression))),
      '=>',
      field('value', choice(
        $._expression,
        $.return_statement,
        $.become_statement,
        $.break_statement,
        $.continue_statement,
        $.yield_statement,
      )),
    )),

    // `when { c => a … else => b }`: a choice among conditions, the first
    // that holds.
    when_expression: $ => seq(
      'when',
      field('body', $.when_block),
    ),

    when_block: $ => seq(
      '{',
      optional($._list_separators),
      repeat(seq($.when_arm, optional($._list_separators))),
      '}',
    ),

    // An arm's condition, or `else` for the last; its value may be a jump.
    when_arm: $ => prec.right(seq(
      field('condition', choice($._expression, 'else')),
      '=>',
      field('value', choice(
        $._expression,
        $.return_statement,
        $.become_statement,
        $.break_statement,
        $.continue_statement,
        $.yield_statement,
      )),
    )),

    // `requires(condition, note)` after a signature: what every call must
    // satisfy. A word only here.
    requires_clause: $ => seq(
      'requires',
      '(',
      $._expression,
      optional(seq(',', $._expression)),
      optional(','),
      ')',
    ),

    assert_expression: $ => seq(
      'assert',
      '(',
      $._expression,
      optional(seq(',', $._expression)),
      optional(','),
      ')',
    ),

    // ---- Patterns ----------------------------------------------------

    _pattern: $ => choice(
      $.wildcard_pattern,
      $.identifier_pattern,
      $.literal_pattern,
      $.range_pattern,
      $.tuple_pattern,
      $.slice_pattern,
      $.variant_pattern,
      $.or_pattern,
      $.var_pattern,
    ),

    wildcard_pattern: _ => '_',

    identifier_pattern: $ => $.identifier,

    // `var name`: a name bound to a variable of its own.
    var_pattern: $ => seq('var', field('name', $.identifier)),

    literal_pattern: $ => choice(
      seq(optional('-'), $.integer),
      $.boolean,
      $.string,
      $.char,
      $.byte,
    ),

    // `'a'..='z'`, `0..10`, `..0`, `10..`: the values between two ends,
    // each a literal or a constant. What can end one after
    // `..` does, as the compiler's parser reads it.
    range_pattern: $ => prec.right(choice(
      seq(
        field('start', $._range_bound),
        choice('..', '..='),
        optional(field('end', $._range_bound)),
      ),
      seq(choice('..', '..='), field('end', $._range_bound)),
    )),

    // A literal or a name before `..` is a range's start, as the
    // compiler's parser reads it, not a pattern followed by a range
    // expression.
    _range_bound: $ => choice(
      prec(1, seq(optional('-'), $.integer)),
      prec(1, $.char),
      prec(1, $.byte),
      prec(1, $.identifier),
      prec(1, $.scoped_identifier),
    ),

    // `(x, y)`, `(x: across, ..)`: a tuple taken apart by position, or a
    // struct by its fields' names, as the type being matched says.
    tuple_pattern: $ => seq('(', commaSep1(choice($.binder, $.rest_pattern)), ')'),

    // `[first, ..rest]`, `[.., last]`, `[]`: an array or a slice by its
    // elements. `..rest` reads as a range to the name, which the checker
    // tells apart.
    slice_pattern: $ => seq('[', commaSep(choice($._pattern, $.rest_pattern)), ']'),

    // `.Some(x)`, `Shape::Circle`; `Point(x, y)`, which the checker refuses
    // with the fix that drops the name. A bare name is an identifier
    // pattern: whether it names a variant or binds one is the checker's to
    // say.
    variant_pattern: $ => choice(
      seq('.', field('name', $.identifier), optional($.binders)),
      seq(field('name', $.scoped_identifier), optional($.binders)),
      seq(field('name', $.identifier), $.binders),
    ),

    binders: $ => seq('(', commaSep(choice($.binder, $.rest_pattern)), ')'),

    rest_pattern: _ => '..',

    binder: $ => choice(
      seq(field('field', $.identifier), optional(seq(':', field('pattern', $._pattern)))),
      seq(field('field', $._keyword_field), ':', field('pattern', $._pattern)),
      $._pattern,
    ),

    // After `is`, a `|` is the pattern's, not an integer's or,
    // as the compiler's parser reads it.
    or_pattern: $ => prec.left(PREC.comparison + 1, seq($._pattern, '|', $._pattern)),

    // ---- Tokens ------------------------------------------------------

    identifier: _ => /[A-Za-z_][A-Za-z0-9_]*/,

    // A name where a type or a field is meant: an identifier, called what
    // it is for the queries.
    _type_identifier: $ => alias($.identifier, $.type_identifier),

    _field_identifier: $ => alias($.identifier, $.field_identifier),

    // A keyword where only a field's name can stand: `talk.when`.
    _keyword_field: $ => alias(choice(...KEYWORDS), $.field_identifier),

    _field_name: $ => choice($._field_identifier, $._keyword_field),

    self: _ => 'self',

    boolean: _ => choice('true', 'false'),

    null: _ => 'null',

    integer: _ => token(choice(
      /0x[0-9a-fA-F](_?[0-9a-fA-F])*/,
      /0o[0-7](_?[0-7])*/,
      /0b[01](_?[01])*/,
      /[0-9](_?[0-9])*/,
    )),

    float: _ => token(choice(
      /[0-9](_?[0-9])*\.[0-9](_?[0-9])*([eE][+-]?[0-9](_?[0-9])*)?/,
      /[0-9](_?[0-9])*[eE][+-]?[0-9](_?[0-9])*/,
    )),

    string: $ => choice(
      seq(
        '"',
        repeat(choice(
          $.string_content,
          $.escape_sequence,
          $.interpolation,
        )),
        token.immediate('"'),
      ),
      // A text block: the lines between two `"""`s.
      seq(
        '"""',
        repeat(choice(
          $.text_block_content,
          $.escape_sequence,
          $.interpolation,
        )),
        token.immediate('"""'),
      ),
    ),

    string_content: _ => token.immediate(prec(1, /[^"\\\n]+/)),

    escape_sequence: _ => token.immediate(seq(
      '\\',
      choice(/[ntr0\\"']/, /u\{[0-9a-fA-F]{1,6}\}/),
    )),

    // `\(value)` in a string, and `\(value, width: 4, fill: '0')`.
    interpolation: $ => seq(
      token.immediate('\\('),
      $._expression,
      repeat(seq(',', field('option', $.identifier), ':', $._expression)),
      ')',
    ),

    char: $ => seq(
      "'",
      choice(token.immediate(/[^'\\\n]/), $.escape_sequence),
      token.immediate("'"),
    ),

    // `b'x'`: the byte of an ASCII character.
    byte: $ => seq(
      "b'",
      choice(token.immediate(/[^'\\\n]/), $.escape_sequence),
      token.immediate("'"),
    ),

    comment: _ => token(seq('//', /[^\n]*/)),
  },
});
