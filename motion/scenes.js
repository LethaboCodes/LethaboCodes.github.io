import {
    Mesh, Points, ShaderMaterial, InstancedBufferGeometry, InstancedBufferAttribute,
    BufferGeometry, Float32BufferAttribute, DoubleSide, AdditiveBlending
} from './three.module.js';

// Coordinates are expressed in the local artwork frame, independent of page scroll.
const common = `
uniform float t, pixel, compact;
uniform vec2 tilt;
const float TAU = 6.2831853;
mat2 spin(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c,s,-s,c);
}
`;

// Three sweeping silk panels. The cross-section twists along the spine,
// opening the surface to the light as it rises behind the portrait.
const silkVertex = common + `
uniform float frameScale;
attribute float layer;
varying vec3 n, pos;
varying vec2 cloth;
varying float sheet;

vec3 surface(float u, float v, float k) {
    float a = u * TAU * .5;
    float phase = .27*t + .68*tilt.x;
    float curl = .20*sin(phase + 4.2*u + k);
    float arch = sin(2.28*a - .26 + curl + .49*k);
    float ridge = .095*sin(3.2*a - .24*t + k*1.2 + tilt.y*.6);
    // Level the spine as it passes the shoulder so the next folds remain in frame.
    float rise = mix(.87*u, .74, smoothstep(.78,1.1,u));
    float y = -.49 + rise + .32*arch + ridge + .185*k;
    // Extend the falling end through the bottom edge at full width.
    float lead = 1. - smoothstep(.02,.25,u);
    y = mix(y, -.75 + 4.45*u + .16*k + .58*ridge, lead);
    float z = .23*cos(2.*a + .24*t) + .19*k;
    float section = mix(max(.0001,sin(a)),.65,lead);
    section = mix(section,.83,smoothstep(.7,.98,u));
    float width = (.44 + .12*cos(2.*a + .26*t + k)) * pow(section,.65);
    float angle = 1.19*sin(1.81*a + .44 + .52*k + curl) + .39*k + .52*v + .19*tilt.y;
    float b = width * v;
    float x = -.99 + 2.19*u + .055*k + .06*sin(phase + k);
    vec3 p = vec3(x - b*.36, y + cos(angle)*b, z + sin(angle)*b);
    p.y += .045*v*v*sin(4.*a - phase) + .05*tilt.y;
    p.xz = spin(.13*tilt.x)*p.xz;
    p.xy *= 1.+.075*p.z;
    // On stacked layouts turn the end down earlier, inside the portrait frame.
    p.x = mix(p.x, (p.x-.12)*1.12 + .49*(1.-smoothstep(.0,.44,u)), compact);
    return p;
}
void main() {
    // Each unit of u spans 2.19 * .75 clip units. Extend the mesh past the
    // new right edge without moving the portion already behind the portrait.
    float extra = 2. * (1./frameScale - 1.) / (2.19 * .75);
    float u = mix(-.26,1.22 + extra,position.x), v = position.y;
    vec3 p = surface(u, v, layer);
    vec3 du = surface(u+.0005, v, layer) - p;
    vec3 dv = surface(u, v+.001, layer) - p;
    n = normalize(cross(du,dv));
    pos = p;
    cloth = vec2(u,v);
    sheet = layer;
    // The desktop canvas is a third wider on the left. Keep the portrait end anchored.
    p.x = mix(.75*p.x + .25, p.x, compact);
    p.x = (p.x + 1.) * frameScale - 1.;
    gl_Position = vec4(p.xy,-p.z*.5,1.);
}
`;

const silkFragment = common + `
varying vec3 n, pos;
varying vec2 cloth;
varying float sheet;
float softbox(float d, float w) {
    return exp(-d*d / (w*w));
}
void main() {
    vec3 N = normalize(n);
    vec3 V = normalize(vec3(-pos.xy*.18,1.));
    vec3 r = reflect(-V,N);
    float fresnel = pow(1.-clamp(abs(dot(N,V)),0.,1.),2.);
    float band = dot(r,normalize(vec3(.2,.92,-.27))) + .12*sin(t*.33+tilt.x);
    float light = .16 + .68*smoothstep(-1.,.91,r.y) + .49*softbox(band+.68,.18)
                + .49*softbox(r.x-.4,.25) - .42*softbox(band-.5,.22)
                + .19*softbox(band-.73,.065) + .08*sheet;
    light = mix(light,.11,fresnel*.88);
    // Filter hairline threads in screen space, including at grazing angles.
    float strand = cloth.y * 20.;
    float footprint = max(fwidth(strand), .001);
    float fiber = abs(fract(strand+.5)-.5);
    float thread = (1.-smoothstep(.0,footprint*.92,fiber)) * (1.-smoothstep(.32,.85,footprint));
    light += thread * mix(.15,-.13,smoothstep(.35,.65,light));
    float edge = 1.-smoothstep(0.,max(.001,2.5*fwidth(cloth.y)),1.-abs(cloth.y));
    light = mix(light,.94,edge*.55);
    // Keep the dark text readable and restore deep shadows below the last line.
    float fill = (1.-compact) * (1.-smoothstep(-1.05,-.80,pos.x))
               * smoothstep(-1.02,-.86,pos.y);
    light = mix(light, .64 + .36*clamp(light,0.,1.), fill);
    float alpha = .77 + .15*fresnel + .04*sheet - .23*edge;
    gl_FragColor = vec4(vec3(clamp(light,.08,1.)), alpha);
}
`;

// Bent strips run through a travelling saddle. Their pitch and spacing
// vary along the sweep, with the near ends opening towards the viewer.
const folds = `
vec3 surface(float u, float v, float k) {
    float a = (u - .5)*3.45;
    float x = (k-.5)*3.35;
    float phase = 3.65*x + 1.9*a + .38*t + tilt.x*.45;
    float bow = sin(phase) * .22 + .13*sin(1.8*x - 2.3*a - .31*t);
    float pitch = .7 + .6*cos(phase) + .16*sin(.33*t) + tilt.y*.23;
    vec2 edge = spin(pitch) * vec2(.018*cos(v),.18*sin(v));
    float z = bow + edge.y + .08*x;
    float bend = .27*sin(2.2*a + 1.8*x - .25*t);
    vec3 p = vec3(x + edge.x + bend + .22*a, a, z);
    p.xz = spin(.19 + .11*tilt.x)*p.xz;
    p.yz = spin(.31 + .12*tilt.y)*p.yz;
    p.xy = spin(-.27 + .12*sin(.17*t) + compact*.51)*p.xy;
    p.xy *= (1.+.23*p.z);
    p.x += .04*tilt.x;
    return p;
}
`;

const vertex = `
attribute float layer;
varying vec3 n, pos;
varying float groove;
void main() {
    float u = position.x, v = position.y;
    vec3 p = surface(u,v,layer);
    vec3 du = surface(u+.00035,v,layer) - p;
    vec3 dv = surface(u,v+.008,layer) - p;
    n = normalize(cross(du,dv));
    pos = p;
    groove = sin(v);
    gl_Position = vec4(p.xy,-p.z*.5,1.);
}
`;

const graphite = `
varying vec3 n, pos;
varying float groove;
float panel(float x, float width) {
    return exp(-x*x/(width*width));
}
void main() {
    vec3 N = normalize(n);
    vec3 V = normalize(vec3(-pos.x*.21,-pos.y*.21,1.));
    if (dot(N,V)<0.) N = -N;
    vec3 r = reflect(-V,N);
    r.xz = spin(.14*sin(.38*t)+.1*tilt.x)*r.xz;
    float rim = pow(1.-max(0.,dot(N,V)),3.);
    float strip = dot(r,normalize(vec3(.65,.85,-.38)));
    float ceiling = smoothstep(-.45,.92,r.y);
    float key = panel(strip-.35,.24);
    float line = panel(strip-.57,.045);
    float fill = panel(r.x+.64,.18)*smoothstep(-.8,.4,r.z);
    float bounce = panel(r.y+.72,.12);
    float occlusion = (.62+.38*abs(groove)) * smoothstep(-1.35,.42,pos.z);
    float light = (.055 + .1*ceiling + .34*key + .38*line + .22*fill + .1*bounce)
            * (.32+.68*occlusion) + .14*rim;
    float edge = smoothstep(0.,.45,abs(pos.y));
    float safe = mix(.46,.73,edge);
    safe = mix(safe,.49+.23*smoothstep(.3,.95,pos.y),compact);
    light *= safe;
    light *= .56+.44*smoothstep(-.35,.45,pos.z);
    light = min(light, .39);
    gl_FragColor = vec4(vec3(min(light,.99)),1.);
}
`;

function panels(dark, low) {
    const rows = dark ? (low ? 32 : 40) : 3;
    const length = dark ? (low ? 48 : 88) : (low ? 160 : 256);
    const sides = dark ? (low ? 12 : 16) : (low ? 20 : 32);
    // Each folded strip has a closed elliptical section. Silk spans an open sheet.
    const vertices = [], indices = [], phases = [];
    for (let i = 0; i <= length; i++) {
        for (let j = 0; j <= sides; j++) {
            vertices.push(i / length, dark ? j * Math.PI * 2 / sides : j * 2 / sides - 1, 0);
            if (i && j) {
                const a = i * (sides + 1) + j, b = a - sides - 1;
                indices.push(b-1, a-1, a, b-1, a, b);
            }
        }
    }
    for (let i = 0; i < rows; i++) phases.push(dark ? i / (rows - 1) : i - 1);
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    geo.setAttribute('layer', new InstancedBufferAttribute(new Float32Array(phases), 1));
    geo.instanceCount = rows;
    geo.setIndex(indices);
    return geo;
}
const pointsVertex = common + `
varying float intensity;
void main() {
    float x = position.x, d = position.y, seed = position.z;
    float phase = t*.52 + tilt.x*.57;
    float spread = smoothstep(.18,.96,abs(x+.27*sin(phase)));
    float random = sin(seed*143.73);
    float a = 3.3*x + d*2.2 + phase;
    float wave = .41*sin(a) + .13*cos(x*5.2-d*3.7-t*.37);
    float pleat = .13*cos(5.*d + x*3.7 + .38*t);
    vec3 p = vec3(x,wave + pleat + d*.23,d*.51 + .2*cos(a));
    p.yz = spin(.22*sin(.36*t) + tilt.y*.38)*p.yz;
    p.xy = spin(.12*tilt.x - .06)*p.xy;
    p.xy += spread*.19*vec2(random, sin(seed*82.2 + t*.34));
    p.xy *= 1.+p.z*.13;
    p.y *= mix(.94,1.13,compact);
    p.xy += .045*tilt;
    gl_Position = vec4(p.xy,-p.z,1.);
    float density = .55+.45*cos(6.*d + a*.82);
    float focus = smoothstep(-.7,.7,p.z);
    intensity = (.16+.56*density+.2*focus) * (1.-smoothstep(.66,1.04,abs(p.x)))
                * (.74+.26*random);
    gl_PointSize = max(1.,pixel*(1.04+1.35*focus+.43*random));
}
`;
const pointsFragment = `
varying float intensity;
void main() {
    float r = length(gl_PointCoord-.5);
    gl_FragColor = vec4(vec3(1.),intensity*(1.-smoothstep(.18,.5,r)));
}
`;

function lattice(low) {
    const columns = low ? 98 : 156;
    const rows = low ? 48 : 74;
    const data = [];
    for (let i = 0; i < columns; i++) {
        for (let j = 0; j < rows; j++) {
            data.push(i*2.25/columns-1.125, j*2/rows-1, i*rows+j);
        }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(data, 3));
    return geometry;
}

export function createArtwork(name, low, uniforms) {
    const dark = name === 'folds';
    const field = name === 'field';
    const material = new ShaderMaterial({
        uniforms,
        vertexShader: field ? pointsVertex : dark ? common + folds + vertex : silkVertex,
        fragmentShader: field ? pointsFragment : dark ? common + graphite : silkFragment,
        side: DoubleSide,
        transparent: !dark, depthWrite: dark,
        forceSinglePass: !field && !dark,
        ...(field && { blending: AdditiveBlending, depthTest: false })
    });
    const object = field ? new Points(lattice(low), material) : new Mesh(panels(dark, low), material);
    object.frustumCulled = false;
    return object;
}
