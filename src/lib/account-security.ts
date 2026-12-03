export const securityEventLabels:Record<string,string>={
 REGISTERED:"注册账号",LOGIN:"成功登录",PASSWORD_CHANGED:"修改密码",PASSWORD_RESET:"重置密码",PERSONAL_UPDATED:"修改个人资料",MEMBER_CREATED:"创建成员账号",MEMBER_ACTIVATED:"邮箱验证激活",ROLE_CHANGED:"成员角色变更",MEMBER_DISABLED:"成员停用",MEMBER_REOPENED:"重新开放激活",
};
export function securityEventText(event:string){return securityEventLabels[event]||"未知安全事件";}
export function securityActorText(actor:string){return actor==="SELF"?"本人":actor==="ADMIN"?"企业管理员":"未知";}
