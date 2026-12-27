(function(root){
  'use strict';
  const {SAT,orient2d}=root.PrepProductionLib;
  const EPS=1e-8;
  function point(p){
    if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('缺少二维坐标');
    return p;
  }
  const sub=(a,b)=>[point(a)[0]-point(b)[0],a[1]-b[1]];
  const dot=([x,y],[u,v])=>x*u+y*v;
  const norm=a=>Math.hypot(...a);
  function unit(v){
    const n=norm(v);if(n<EPS)throw Error('方向向量为零');return v.map(x=>x/n);
  }
  const vec=p=>new SAT.Vector(...point(p));
  function side(a,b,p,tolerance=EPS){
    const d=norm(sub(b,a));if(d<EPS)throw Error('轴线端点重合');
    // orient2d returns negative for counterclockwise in world coordinates.
    const det=-orient2d(...a,...b,...point(p));
    return Math.abs(det)<=tolerance*d?0:Math.sign(det);
  }
  function polygon(points){
    if(!Array.isArray(points)||points.length<3)throw Error('需要凸轮廓');
    let sign=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      for(const p of points){
        const s=side(a,b,p);
        if(s&&sign&&s!==sign)throw Error('凹形或交叉轮廓需先拆分');
        sign=sign||s;
      }
    }
    if(!sign)throw Error('轮廓没有面积');
    return new SAT.Polygon(new SAT.Vector(),(sign>0?points:[...points].reverse()).map(vec));
  }
  function collision(a,b){
    const response=new SAT.Response();
    if(!SAT.testPolygonPolygon(polygon(a),polygon(b),response))return '分离';
    return response.overlap<=EPS?'接触':'穿透';
  }
  function distance(p,a,b){
    const ab=sub(b,a),u=Math.max(0,Math.min(1,dot(sub(p,a),ab)/(dot(ab,ab)||1)));
    return norm(sub(sub(p,a),ab.map(x=>x*u)));
  }
  function edgeHit(a,b,c,d){
    const cross=side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0;
    return cross?0:Math.min(distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b));
  }
  function segments(o){
    if(o.points.length===2){unit(sub(...o.points));return [o.points]}
    polygon(o.points);return o.points.map((p,i)=>[p,o.points[(i+1)%o.points.length]]);
  }
  function inside(p,o){
    return o.points.length>2&&SAT.pointInPolygon(vec(p),polygon(o.points))||
      segments(o).some(([a,b])=>distance(p,a,b)<=EPS);
  }
  function pathCheck({unit:scale,obstacles=[]},path,width){
    if(scale!=='m'||!Number.isFinite(width)||width<=0)return {ok:null,reason:'缺比例或通行宽度'};
    if(path.length<2)throw Error('通路至少两个点');
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];unit(sub(a,b));
      for(const o of obstacles)if(o.passable!==true&&(inside(a,o)||inside(b,o)||segments(o).some(([c,d])=>edgeHit(a,b,c,d)<=width/2+EPS)))
        return {ok:false,obstacle:o.id,segment:i};
    }
    return {ok:true};
  }
  function reach(layout,a,b,radius){
    if(layout.unit!=='m'||![a.height,b.height,radius].every(Number.isFinite)||radius<=0)return null;
    return Math.hypot(...sub(a.position,b.position),a.height-b.height)<=radius+EPS;
  }
  // Clip a convex footprint to a camera half-plane, retaining partial intersections.
  function clip(points,score){
    const out=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],u=score(a),v=score(b);
      if(u>=0)out.push(a);
      if((u>=0)!==(v>=0))out.push(a.map((x,j)=>x+(b[j]-x)*u/(u-v)));
    }
    return out;
  }
  function project(layout,cam,target){
    const {obstacles=[]}=layout,c=point(cam.position);
    if(obstacles.some(o=>!o.passable&&inside(c,o)))throw Error('机位落在障碍物上 '+cam.id);
    const f=unit(point(cam.forward)),right=[f[1],-f[0]];
    const z=p=>dot(sub(p,c),f),u=p=>dot(sub(p,c),right);
    let pts=target.points||[point(target.position)];
    if(pts.length>1)polygon(pts);
    const result=(visible,side,reason)=>({id:target.id,visible,side,reason});
    pts=clip(pts,p=>z(p)-EPS);
    if(!pts.length)return result(false,null,'机位后方');
    const direction=()=>{
      const xs=pts.map(u);
      return Math.min(...xs)>EPS?'画面右':Math.max(...xs)<-EPS?'画面左':'画面中央';
    };
    if(!(Number.isFinite(cam.fov)&&cam.fov>0&&cam.fov<180))return result(null,direction(),'水平视场角未知');
    const slope=Math.tan(cam.fov*Math.PI/360);
    pts=clip(clip(pts,p=>z(p)*slope-u(p)),p=>z(p)*slope+u(p));
    if(!pts.length)return result(false,null,'水平视场外');
    const ray=p=>{
      let uncertain=false;
      for(const o of obstacles){
        if(o.id===target.id)continue;
        for(const [a,b] of segments(o)){
          if(edgeHit(c,p,a,b)>EPS)continue;
          if(o.material!=='solid'||![o.height,cam.height,target.height].every(Number.isFinite)){uncertain=true;continue}
          const n=sub(a,b),normal=[-n[1],n[0]],den=dot(sub(p,c),normal);
          if(Math.abs(den)<EPS){uncertain=true;continue}
          const t=dot(sub(a,c),normal)/den;
          if(t>=0&&t<1-EPS&&o.height>=cam.height+t*(target.height-cam.height))return false;
        }
      }
      return uncertain?null:true;
    };
    const rays=pts.map(ray);
    if(rays.includes(true))return result(true,direction(),'水平视场内有可见点');
    if(rays.includes(null)||pts.length>1)return result(null,direction(),'遮挡范围、材质或高度待核');
    return result(false,null,'被实体遮挡');
  }
  root.PrepSpatial={side,collision,pathCheck,reach,project};
})(typeof window==='undefined'?globalThis:window);
