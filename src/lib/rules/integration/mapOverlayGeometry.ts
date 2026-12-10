/** Build paths in grid units, once per changed area rather than once per zoom
 * frame. One SVG path replaces the previous rectangle for every affected tile. */
export function mapAreaGeometry(keys:Iterable<string>){
 const cells=new Set(keys),boundary:string[]=[],fill:string[]=[];
 for(const key of cells){
   const [x,y]=key.split(',').map(Number);
   if(!Number.isFinite(x)||!Number.isFinite(y))continue;
   fill.push('M'+x+' '+y+'h1v1h-1z');
   if(!cells.has((x-1)+','+y))boundary.push('M'+x+' '+y+'v1');
   if(!cells.has((x+1)+','+y))boundary.push('M'+(x+1)+' '+y+'v1');
   if(!cells.has(x+','+(y-1)))boundary.push('M'+x+' '+y+'h1');
   if(!cells.has(x+','+(y+1)))boundary.push('M'+x+' '+(y+1)+'h1');
 }
 return {boundary:boundary.join(' '),fill:fill.join(' ')};
}

/** CSS path in placement-local pixels; disjoint cells have independent subpaths.
 * The browser clips the sprite's transformed artwork, not the interaction grid. */
export function spriteCellClipPath(keys:Iterable<string>,left:number,top:number,tilePx:number):string{
 const paths:string[]=[];
 for(const key of new Set(keys)){
  const [x,y]=key.split(',').map(Number);
  if(!Number.isInteger(x)||!Number.isInteger(y))continue;
  paths.push('M'+(x*tilePx-left)+' '+(y*tilePx-top)+'h'+tilePx+'v'+tilePx+'h-'+tilePx+'z');
 }
 return 'path("'+(paths.join(' ')||'M0 0z')+'")';
}
