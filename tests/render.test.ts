import ts from 'typescript'
import { describe,expect,it } from 'vitest'

// Walk the TypeScript program, including imported helpers reached through the
// checker. Looking only at the literal body of the RAF would miss delegated work.
const config=ts.readConfigFile('tsconfig.json',ts.sys.readFile)
const opts=ts.parseJsonConfigFileContent(config.config,ts.sys,process.cwd())
const program=ts.createProgram(opts.fileNames,opts.options)
const checker=program.getTypeChecker()
const root=process.cwd().replaceAll('\\','/')+'/src/'
const src=program.getSourceFiles().filter(f=>!f.isDeclarationFile && f.fileName.replaceAll('\\','/').startsWith(root))
const files=new Set(src)
const allocCalls=/^(clone|slice|splice|map|flatMap|flat|filter|toArray|concat|split|bind|toReversed|toSorted|entries|keys|values|fromEntries|assign|of|create|match|matchAll)$/

function forbidden(node:ts.Node):boolean {
  if(ts.isNewExpression(node) || ts.isObjectLiteralExpression(node) || ts.isArrayLiteralExpression(node)
    || ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)
    || ts.isSpreadElement(node) || ts.isSpreadAssignment(node) || ts.isRegularExpressionLiteral(node)
    || ts.isTemplateExpression(node) || ts.isForOfStatement(node)) return true
  return ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
    && allocCalls.test(node.expression.name.text)
}

function handler(node:ts.Node|undefined):ts.FunctionLikeDeclaration|undefined {
  if(!node) return
  if(ts.isMethodDeclaration(node) || ts.isFunctionDeclaration(node) || ts.isArrowFunction(node)
      || ts.isFunctionExpression(node)) return node
  if(ts.isVariableDeclaration(node) || ts.isPropertyDeclaration(node)) return handler(node.initializer)
  if(ts.isIdentifier(node) || ts.isPropertyAccessExpression(node)) {
    const symbol=checker.getSymbolAtLocation(node)
    if(symbol) return handler(symbol.flags & ts.SymbolFlags.Alias
      ?checker.getAliasedSymbol(symbol).valueDeclaration:symbol.valueDeclaration)
  }
}

function where(node:ts.Node) {
  const file=node.getSourceFile()
  return file.fileName.slice(process.cwd().length+1)+':'+(file.getLineAndCharacterOfPosition(node.getStart()).line+1)
}
describe('render hot paths',()=>{
  it('audits all src update functions, animation callbacks and project callees for allocations',()=>{
    const violations:string[]=[]
    const visited=new Set<ts.Node>()
    let loops=0,updates=0
    function audit(fn?:ts.FunctionLikeDeclaration) {
      if(!fn?.body || visited.has(fn) || !files.has(fn.getSourceFile())) return
      visited.add(fn)
      function check(n:ts.Node) {
        if(forbidden(n)) violations.push(where(n)+' '+n.getText().slice(0,90))
        if(ts.isCallExpression(n)){
          const declaration=checker.getResolvedSignature(n)?.declaration
          if(declaration && files.has(declaration.getSourceFile())) audit(handler(declaration))
          if(ts.isPropertyAccessExpression(n.expression) && n.expression.name.text==='forEach')
            audit(handler(n.arguments[0]))
        }
        ts.forEachChild(n,check)
      }
      check(fn.body)
    }
    function visit(n:ts.Node) {
      if(ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
          && n.expression.name.text==='setAnimationLoop'){
        const callback=handler(n.arguments[0])
        if(!callback) violations.push('Unaudited loop at '+where(n))
        audit(callback)
        loops++
      }
      if((ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isVariableDeclaration(n)
        || ts.isPropertyDeclaration(n)) && n.name?.getText()==='update'){
        audit(handler(n))
        updates++
      }
      ts.forEachChild(n,visit)
    }
    for(const f of src) visit(f)
    expect(loops).toBe(1)
    expect(updates).toBeGreaterThanOrEqual(7)
    expect(visited.size).toBeGreaterThan(updates+5)
    expect(violations).toEqual([])
  })
  it.each(['new THREE.Vector3()', 'new Float32Array(2)','[x,y]','({x:y})','v.clone()','fish.map(fn)','() => 3'])(
    'flags %s in a hot path',expr=>{
      const file=ts.createSourceFile('fixture.ts','function update(){const x='+expr+'}',ts.ScriptTarget.Latest,true)
      function has(n:ts.Node):boolean {return (!ts.isFunctionDeclaration(n) && forbidden(n)) || !!ts.forEachChild(n,has)}
      expect(has(file)).toBe(true)
    })
  it('uses a single renderer pass without postprocessing, physics or realtime shadows',()=>{
    const code=src.map(f=>f.text).join('\n')
    expect(code.match(/renderer\.render\(/g)).toHaveLength(1)
    expect(code).not.toMatch(/EffectComposer|UnrealBloomPass|OutlinePass|castShadow\s*=\s*true|shadowMap\.enabled\s*=\s*true|ammo\.js|cannon-es|rapier/i)
    expect(code).toMatch(/setClearAlpha\(0\)/)
    expect(code).toMatch(/scene\.background\s*=\s*null/)
  })
})
