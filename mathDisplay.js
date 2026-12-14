// The display grammar is separate from the evaluator. It never evaluates user input.
const mathNamespace = 'http://www.w3.org/1998/Math/MathML';
const operatorPrecedence = {
  '=': 1, '==': 1, '===': 1, '!=': 1, '!==': 1, '<': 1, '>': 1, '<=': 1, '>=': 1,
  '+': 2, '-': 2, '*': 3, '/': 3, '^': 5, '**': 5,
};
const operatorGlyph = {
  '==': '=', '===': '=', '!=': '≠', '!==': '≠', '<=': '≤', '>=': '≥', '-': '−', '*': '·',
};

function parseExpression(source) {
  const tokenPattern = /\s+|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|===|!==|==|!=|<=|>=|\*\*|[=<>+*/^(),-]/y;
  const tokens = [];
  while (tokenPattern.lastIndex < source.length) {
    const result = tokenPattern.exec(source);
    if (!result) throw new SyntaxError('Unsupported formula token');
    if (result[0].trim()) tokens.push(result[0]);
  }
  let position = 0;
  const take = () => tokens[position++];
  const peek = () => tokens[position];

  function expect(expected) {
    if (take() !== expected) throw new SyntaxError(`Expected ${expected}`);
  }

  function readTerm() {
    const token = take();
    if (!token) throw new SyntaxError('Expected a formula term');
    if (token === '+' || token === '-') return { kind: 'unary', operator: token, child: read(4) };
    if (token === '(') {
      const child = read();
      expect(')');
      return { kind: 'group', child };
    }
    if (/^[\d.]/.test(token)) return { kind: 'number', token };
    if (/^["']/.test(token)) return { kind: 'string', token };
    if (!/^[A-Za-z_]/.test(token)) throw new SyntaxError('Expected a formula term');
    if (peek() !== '(') return { kind: 'name', token };

    take();
    const args = [];
    if (peek() !== ')') {
      args.push(read());
      while (peek() === ',') {
        take();
        args.push(read());
      }
    }
    expect(')');
    return { kind: 'call', token, args };
  }

  function read(minimum = 1) {
    let left = readTerm();
    while (Object.hasOwn(operatorPrecedence, peek()) && operatorPrecedence[peek()] >= minimum) {
      const operator = take();
      const precedence = operatorPrecedence[operator];
      const right = read(precedence + (precedence === 5 ? 0 : 1));
      left = { kind: 'binary', operator, left, right };
    }
    return left;
  }

  const expression = read();
  if (position !== tokens.length) throw new SyntaxError('Unexpected formula token');
  return expression;
}

function mathElement(name, ...children) {
  const element = document.createElementNS(mathNamespace, name);
  element.append(...children);
  return element;
}

function unfence(node) {
  while (node.kind === 'group') node = node.child;
  return node;
}

function asMath(node, variables) {
  const operator = (text) => mathElement('mo', operatorGlyph[text] || text);
  const render = (part) => asMath(part, variables);
  const row = (...parts) => mathElement('mrow', ...parts);
  const fences = (...parts) => row(operator('('), ...parts, operator(')'));

  switch (node.kind) {
    case 'number':
      return mathElement('mn', node.token);
    case 'string':
      return mathElement('mtext', node.token.slice(1, -1));
    case 'name': {
      const identifier = mathElement('mi', node.token);
      if (variables.has(node.token)) identifier.setAttribute('data-fx-color', node.token);
      return identifier;
    }
    case 'group':
      return fences(render(node.child));
    case 'unary':
      return row(operator(node.operator), render(node.child));
    case 'binary': {
      const { operator: symbol, left, right } = node;
      if (symbol === '/') return mathElement('mfrac', render(unfence(left)), render(unfence(right)));
      if (symbol === '^' || symbol === '**') {
        return mathElement('msup', render(left), render(unfence(right)));
      }
      return row(render(left), operator(symbol), render(right));
    }
    case 'call': {
      const { token, args } = node;
      if (args.length === 1) {
        const argument = render(unfence(args[0]));
        if (token === 'sqrt') return mathElement('msqrt', argument);
        if (token === 'exp') return mathElement('msup', mathElement('mi', 'e'), argument);
        if (token === 'abs') return row(operator('|'), argument, operator('|'));
      }
      const name = mathElement('mi', token);
      name.setAttribute('mathvariant', 'normal');
      const items = [];
      args.forEach((argument, index) => {
        if (index) items.push(operator(','));
        items.push(render(argument));
      });
      return row(name, operator('⁡'), fences(...items));
    }
    default:
      throw new SyntaxError('Unsupported formula expression');
  }
}

export function createFormulaMath(expression, variables = []) {
  try {
    return mathElement('math', asMath(parseExpression(expression), new Set(variables)));
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return document.createTextNode(expression);
  }
}
