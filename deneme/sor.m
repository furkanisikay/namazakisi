// Sanal iPhone'da kosar: kestirme dosyasinin tetikleyiciyi nasil okudugunu sorar.
#import <Foundation/Foundation.h>
#import <objc/runtime.h>
#import <objc/message.h>
#import <dlfcn.h>
static void dok(Class c){ for(int k=0;k<2;k++){ unsigned n=0; Class h=k?object_getClass(c):c; Method*m=class_copyMethodList(h,&n); for(unsigned i=0;i<n;i++) printf("  %s%s  %s\n",k?"+":"-",sel_getName(method_getName(m[i])),method_getTypeEncoding(m[i])); free(m);} }
int main(int c,char**v){@autoreleasepool{
  printf("yuk %p\n",dlopen("/System/Library/PrivateFrameworks/WorkflowKit.framework/WorkflowKit",RTLD_NOW)); setbuf(stdout,0);
  const char*in_[]={"WFWorkflowTriggers","WFWorkflowNewTriggersKey","WFWorkflowTriggersKey"}; for(const char**p=in_;p<in_+3;p++){ void*q=dlsym(RTLD_DEFAULT,*p); printf("SEMBOL %s %p\n",*p,q); if(q&&strstr(*p,"Key")){ id x=*(__unsafe_unretained id*)q; printf("  = %s\n",[[x description] UTF8String]); } }
  unsigned n=0; Class*l=objc_copyClassList(&n);
  for(unsigned i=0;i<n;i++){ const char*a=class_getName(l[i]); if(strstr(a,"WFWorkflowFile")||strstr(a,"WFWorkflowRecord")||(strstr(a,"Trigger")&&(strstr(a,"WF")||strstr(a,"WorkflowKit")))){ printf("SINIF %s : %s\n",a,class_getSuperclass(l[i])?class_getName(class_getSuperclass(l[i])):""); dok(l[i]); } }
  if(c>1) @try{ NSDictionary*d=[NSDictionary dictionaryWithContentsOfFile:@(v[1])]; Class F=NSClassFromString(@"WFWorkflowFile"); id f=nil;
    SEL s1=NSSelectorFromString(@"initWithDictionary:name:"),s2=NSSelectorFromString(@"initWithDictionary:name:performingMigration:");
    if([F instancesRespondToSelector:s1]) f=((id(*)(id,SEL,id,id))objc_msgSend)([F alloc],s1,d,@"Ayet"); else if([F instancesRespondToSelector:s2]) f=((id(*)(id,SEL,id,id,BOOL))objc_msgSend)([F alloc],s2,d,@"Ayet",YES);
    printf("DOSYA %s\n",[[f description] UTF8String]); SEL r=NSSelectorFromString(@"recordRepresentationWithError:");
    if([f respondsToSelector:r]){ NSError*e=nil; id k=((id(*)(id,SEL,NSError**))objc_msgSend)(f,r,&e); printf("KAYIT %s %s\n",[[k description] UTF8String],[[e description] UTF8String]);
      for(NSString*a in @[@"triggers",@"newTriggers",@"unifiedAutomationTriggers",@"actions"]) @try{ printf("ALAN %s = %s\n",a.UTF8String,[[[k valueForKey:a] description] UTF8String]); }@catch(id x){ printf("ALAN %s yok\n",a.UTF8String);} 
      SEL g=NSSelectorFromString(@"fileRepresentation"); if([k respondsToSelector:g]){ id y=((id(*)(id,SEL))objc_msgSend)(k,g); @try{ printf("GERI %s\n",[[[y valueForKey:@"rootObject"] description] UTF8String]); }@catch(id x){ printf("GERI? %s\n",[[x description] UTF8String]); } } }
  }@catch(id x){ printf("HATA %s\n",[[x description] UTF8String]); }
}return 0;}
