import re,base64,sys
sp=sys.argv[1]; root=sys.argv[2]
s=open(root+'/index.html').read()
s2=re.sub(r"(art/[a-z0-9-]+\.webp)", lambda m:'data:image/webp;base64,'+base64.b64encode(open(root+'/'+m.group(1),'rb').read()).decode(), s)
title=re.search(r"<title>.*?</title>",s2,re.S).group(0)
style=re.search(r"<style>.*?</style>",s2,re.S).group(0)
body=re.search(r"<body[^>]*>(.*)</body>",s2,re.S).group(1)
open(sp+'/collie-tycoon.html','w').write(title+'\n<meta name="claude:viewport-fit-sides" content="cover">\n'+style+'\n'+body)
