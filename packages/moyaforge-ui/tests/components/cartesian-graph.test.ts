import { collectGraphMarkers } from "../../src/components/CartesianGraph/graphExpressions.js";
import { describe, expect, it } from "vitest";
import { compileGraphValue } from "../../src/components/CartesianGraph/graphExpressions.js";
import { inDomain, graphEndpoints } from "../../src/components/CartesianGraph/graphExpressions.js";
import { clampSidebar } from "../../src/components/CartesianGraph/graphViewport.js";
import { nearestGraphHit } from "../../src/components/CartesianGraph/GraphCurveTooltip.js";

const curve = compileGraphValue({ id: "linear", label: "Linear", expression: "x", color: "#123456", domain: [1, 5], openEnd: true });

describe("graph utilities", () => {
  it("compiles expressions and domain predicates", () => {
    const value = compileGraphValue({ id: "square", label: "Square", expression: "y = x^2 {x >= 1}", color: "#123456" });
    expect(value.evaluate(3)).toBe(9);
    expect(value.evaluate(0)).toBeNaN();
    expect(value.equation).toContain("y =");
  });

  it("honors open and closed domain boundaries", () => {
    expect(inDomain(curve, 1)).toBe(true);
    expect(inDomain(curve, 5)).toBe(false);
    expect(inDomain(curve, 0)).toBe(false);
  });

  it("clamps sidebar dimensions", () => {
    expect(clampSidebar(0)).toBe(15);
    expect(clampSidebar(100)).toBe(60);
    expect(clampSidebar(NaN)).toBe(30);
  });

});

it("chooses the nearest native hit, preferring selection at ties", () => {
  const first = {value:curve,x:3,y:3,sx:30,sy:70,distance:1};
  const second = {...first,value:{...curve,id:"second"},distance:4};
  expect(nearestGraphHit([first,second],null)).toBe(first);
  const tied = {...second,distance:1};
  expect(nearestGraphHit([first,tied],"second")).toBe(tied);
  expect(nearestGraphHit([],null)).toBeUndefined();
});

it("renders finite endpoints of strict and inclusive inline restrictions", () => {
  const value = compileGraphValue({id:"interval",label:"Interval",color:"#2563eb",expression:"y = x^2 {1 < x <= 3}"});
  expect(value.evaluate(1)).toBeNaN();
  expect(graphEndpoints(value)).toEqual([{x:1,y:1,open:true},{x:3,y:9,open:false}]);
});

it("keeps a finite upper endpoint without inventing a lower endpoint", () => {
  const value = compileGraphValue({id:"upper",label:"Upper",color:"#2563eb",expression:"y = x {x < 2}"});
  expect(graphEndpoints(value)).toEqual([{x:2,y:2,open:true}]);
});

it("uses callback evaluations for explicit open endpoints", () => {
  const value = compileGraphValue({id:"callback",label:"Callback",color:"#2563eb",evaluate:x=>x*2,domain:[1,4],openEnd:true});
  expect(graphEndpoints(value)).toEqual([{x:1,y:2,open:false},{x:4,y:8,open:true}]);
});

describe("graph markers", () => {
  it("groups coincident endpoints without shifting coordinates", () => {
    const first = compileGraphValue({id:"a",label:"A",color:"#2563eb",expression:"x",domain:[1]});
    const second = compileGraphValue({id:"b",label:"B",color:"#16a34a",expression:"x^2",domain:[1]});
    const groups = collectGraphMarkers([first,second],[0,10,10,0],true);
    expect(groups).toHaveLength(1);
    expect(groups[0].map(({x,y,value})=>({x,y,id:value.id}))).toEqual([{x:1,y:1,id:"a"},{x:1,y:1,id:"b"}]);
  });

  it("collects included integer points even when endpoint markers are disabled", () => {
    const discrete = compileGraphValue({id:"d",label:"Discrete",color:"#ba487f",evaluate:x=>x*x,domain:[1,3],integerOnly:true});
    const groups = collectGraphMarkers([discrete],[0,10,4,0],false);
    expect(groups.flat().map(({x,y,open})=>({x,y,open}))).toEqual([{x:1,y:1,open:false},{x:2,y:4,open:false},{x:3,y:9,open:false}]);
  });

  it("does not merge distinct nearby coordinates", () => {
    const first = compileGraphValue({id:"a",label:"A",color:"#2563eb",expression:"x",domain:[1]});
    const second = compileGraphValue({id:"b",label:"B",color:"#16a34a",expression:"x + 0.001",domain:[1]});
    expect(collectGraphMarkers([first,second],[0,10,10,0],true)).toHaveLength(2);
  });
});

it("plots the factorial gamma extension continuously without standalone integer markers", () => {
  const factorial = compileGraphValue({id:"permutations",label:"Factorial",color:"#c74383",expression:"gamma(x + 1)",domain:[1]});
  expect(factorial.evaluate(3)).toBeCloseTo(6);
  expect(factorial.evaluate(4)).toBeCloseTo(24);
  expect(factorial.evaluate(2.5)).toBeCloseTo(3.3233509704);
  expect(collectGraphMarkers([factorial],[0,30,5,0],true).flat().map(({x,kind})=>({x,kind}))).toEqual([{x:1,kind:"endpoint"}]);
});

it("retains finite endpoints outside the viewport for native clipping", () => {
  expect(collectGraphMarkers([curve],[20,30,40,10],true).flat().map(({x,y})=>[x,y])).toEqual([[1,1],[5,5]]);
});

it("anchors large integer sample ranges independently of pan position", () => {
  const value = compileGraphValue({id:"d",label:"D",color:"#123456",expression:"0",integerOnly:true});
  const sample = (left:number) => collectGraphMarkers([value],[left,1,left+5000,-1],false).flat().map(marker=>marker.x);
  const first = sample(0), second = sample(1);
  expect(first.length).toBeLessThanOrEqual(2000);
  expect(second.every(x=>first.includes(x) || x>5000)).toBe(true);
});
