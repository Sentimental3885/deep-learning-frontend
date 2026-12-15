// Each lesson supplies both a short slide deck and two independent practice items.
const lessons = {
  WEB: [
    ['HTML 与 CSS 基础', ['哪个元素表示主要导航？','nav','span','div','nav 让辅助技术识别导航区，普通容器没有这层语义。'],['哪条声明启用弹性布局？','display: flex','position: relative','float: left','父元素设为 flex 后，直接子元素成为弹性项目。']],
    ['Vue 组件与页面路由',['父组件向子组件传值用什么？','props','emit','watch','父级绑定属性，子级通过 props 接收。'],['在模板中创建站内路由链接用什么？','RouterLink','RouterView','KeepAlive','RouterLink 负责跳转，RouterView 展示匹配的组件。']],
  ],
  STA: [
    ['条件概率',['已知 P(A∩B)=0.2，P(B)=0.5，求 P(A|B)。','0.4','0.1','0.7','把样本空间限制在 B 中，交集概率除以 P(B)。'],['独立事件 A、B 的概率均为 0.5，同时发生的概率是？','0.25','0.5','1','独立事件的交集概率等于两者概率的乘积。']],
    ['期望与方差',['公平六面骰子点数的期望是？','3.5','3','4','六个等可能点数的平均值为 21 ÷ 6。'],['Var(2X) 等于什么？','4Var(X)','2Var(X)','Var(X)','偏差扩大两倍后，平方偏差扩大四倍。']],
  ],
  CO: [
    ['数值表示',['二进制 1011 对应的无符号十进制数是？','11','13','9','按位权求和得到 8 + 2 + 1。'],['8 位补码可表示的最小值是？','−128','−127','0','n 位补码下界为 −2 的 n−1 次幂，即 −(2⁷)。']],
    ['存储层次',['哪种存储通常最靠近运算器？','寄存器','主存','硬盘','寄存器位于处理器内部，直接提供操作数。'],['重复访问同一地址体现什么特性？','时间局部性','空间局部性','随机性','短时间内再次访问同一数据是时间局部性。']],
  ],
  DS: [
    ['线性表与链表',['已知单链表前驱节点，插入一个节点的时间复杂度是？','O(1)','O(n)','O(log n)','仅需调整常数个指针，无需从头查找。'],['按下标访问数组元素的复杂度是？','O(1)','O(n)','O(n²)','连续存储允许按首地址和元素宽度直接定位。']],
    ['栈与队列',['依次压入 A、B、C，首次出栈的是？','C','A','B','栈遵循后进先出规则。'],['广度优先遍历通常使用什么？','队列','栈','堆','先进先出保证先发现的同层节点先处理。']],
  ],
  MATH: [
    ['整除与同余',['17 除以 5 的非负余数是？','2','3','4','17 = 3 × 5 + 2。'],['24 和 18 的最大公因数是？','6','3','12','24 除以 18 余 6，18 能被 6 整除。']],
    ['模运算',['3 在模 7 下的乘法逆元是？','5','3','2','3 × 5 = 15，与 1 模 7 同余。'],['(8 + 9) mod 6 等于多少？','5','4','3','17 = 2 × 6 + 5，取非负余数。']],
  ],
  CYS: [
    ['信息安全基本属性',['防止未经授权的阅读对应哪项属性？','机密性','完整性','可用性','机密性要求仅授权主体能读取信息。'],['保证数据没有被擅自修改对应什么？','完整性','可用性','匿名性','完整性关注数据是否保持准确且未被非法更改。']],
    ['身份与权限',['只授予完成任务所需的权限体现什么原则？','最小权限','默认开放','权限共享','缩小权限范围可以减少误操作的影响。'],['确认用户是谁属于哪一步？','身份认证','资源授权','数据备份','认证核实身份，授权决定可以访问哪些资源。']],
  ],
  NET: [
    ['网络分层',['IP 属于哪一层？','网络层','应用层','物理层','IP 提供跨网络的寻址与转发。'],['TCP 属于哪一层？','传输层','网络层','链路层','TCP 为应用提供可靠的字节流传输。']],
    ['应用层服务',['域名解析通常使用什么服务？','DNS','FTP','SMTP','DNS 将域名映射到地址等记录。'],['网页资源常用哪种应用层协议传输？','HTTP','ARP','ICMP','HTTP 定义了网页资源的请求和响应语义。']],
  ],
}

export function sampleMaterials({ id, code, courseName }) {
  const units = lessons[code]
  const points = units.map(unit => unit[0])
  const questions = units.flatMap(unit => unit.slice(1)).map(([prompt, correct, b, c, explanation], i) => {
    const answer = [1, 0, 2, 1][i]
    const options = [b, c]
    options.splice(answer, 0, correct)
    return { prompt, options, answer, explanation }
  })
  const outline = units.map(([name, ...items], i) => '第 ' + (i+1) + ' 周　' + name + '\n' + items.map(q => '• ' + q[4]).join('\n')).join('\n\n')
  return [
    { type:'SYLLABUS', title:courseName+'课程大纲', description:'学习目标：掌握'+points.join('、')+'，能结合例题解释解题过程。', text: outline+'\n\n学习安排：课前阅读课件，课后完成题库练习，疑问发至课程答疑。' },
    ...units.map(([title,...items], i) => ({ type:'SLIDES', title, teachingWeek:i+1, description:items.map(q=>q[0]).join(' '),
      slides:items.map(q=>[q[0], q[1], q[4]]) })),
    { type:'QUESTION_BANK', title:courseName+'基础练习', questionCount:questions.length, knowledgePoints:points, questions, description:points.join(' · ')+'　单选题，交卷后查看解析。',
      text:questions.map((q,i)=>(i+1)+'. '+q.prompt+'\n'+q.options.map((v,j)=>'ABC'[j]+'. '+v).join('\n')).join('\n\n') },
    { type:'SLIDES', title:courseName+'复习提纲', description:'两周重点回顾与自测建议', text:outline+'\n\n复习建议：独立完成练习，再逐题核对解析。' },
  ].map((item,index)=>{
    const materialId = (id-1)*10 + index+1
    const file = { uploadId: -materialId, filename:item.title+(item.slides?'.pptx':'.txt'),
      mimeType:item.slides?'application/vnd.openxmlformats-officedocument.presentationml.presentation':'text/plain' }
    return { ...item, id:materialId, offeringId:id, attachments:[file] }
  })
}

export async function sampleDownload(item) {
  const file = item.attachments[0]
  let blob
  if (item.slides) {
    const { default: Presentation } = await import('pptxgenjs')
    const deck = new Presentation()
    deck.layout = 'LAYOUT_WIDE'
    item.slides.forEach(([prompt, answer, explanation], i)=>{
      const slide = deck.addSlide()
      slide.background = {color:'F2F6EE'}
      ;[item.title+'     /     0'+(i+1),prompt,answer,explanation].forEach((line,n)=>{
        slide.addText(line,{x:0.9,y:[0.6,1.6,3.2,4.7][n],w:11.5,h:1.1,fontFace:'Microsoft YaHei',
          fontSize:[17,28,36,21][n],bold:n===2,color:n===2?'386246':'203349',fit:'shrink'})
      })
    })
    blob = await deck.write({outputType:'blob'})
  } else blob = new Blob(['\uFEFF',item.title,'\n\n',item.description,'\n\n',item.text],{type:file.mimeType})
  return {...file,fileSize:blob.size,downloadUrl:URL.createObjectURL(blob)}
}
