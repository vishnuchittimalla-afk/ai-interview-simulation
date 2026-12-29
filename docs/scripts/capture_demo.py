"""Capture the actual built InterviewAI UI using local synthetic API responses.
No live API, Gemini quota, or MongoDB writes. Run from the repository.
"""
import http.server, threading, functools, json, pathlib, statistics
from datetime import datetime, timedelta, timezone
from playwright.sync_api import sync_playwright
REPO = pathlib.Path(__file__).resolve().parents[2]
ROOT = REPO / 'frontend' / 'dist'
OUT = REPO / 'docs' / 'screenshots'
if not (ROOT / 'index.html').is_file():
    raise SystemExit("Build the frontend first: cd frontend && VITE_API_BASE_URL='' npm run build")
OUT.mkdir(parents=True, exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0), functools.partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
user={'id':'demo-fixture-user','name':'Demo Candidate','email':'demo@example.test'}
role='Software Development Engineer'
skills=['Java','DBMS']
questions=[{'id':1,'skill':'Java','question':'How do equals() and hashCode() work together in Java hash-based collections?'},{'id':2,'skill':'DBMS','question':'What is database normalization, and how does it prevent data anomalies?'},{'id':3,'skill':'Java','question':'What is the difference between an interface and an abstract class in Java?'}]
answers=[
'The equals() method defines logical equality between objects. Equal objects must have the same hash code, although unequal objects can have the same hash code. HashMap uses the hash to locate a bucket and equals() to distinguish keys within it. Overriding equals() without hashCode() can cause logically equal keys to be stored or retrieved inconsistently.',
'Normalization organizes data into related tables to reduce redundancy and avoid insertion, update and deletion anomalies. For example, store customer information separately from orders and use a foreign key to connect them.',
'An interface defines a contract implemented by classes. An abstract class can provide shared implementation and state. A class can implement multiple interfaces but extend only one class.'
]
scores=[dict(clarity=95,relevance=100,correctness=100,completeness=95),dict(clarity=90,relevance=95,correctness=85,completeness=70),dict(clarity=90,relevance=95,correctness=90,completeness=75)]
strengths=[['Accurately describes the equality and hashing contract.','Explains the impact on HashMap lookup.'],['Identifies common data anomalies.','Uses a concrete relational example.'],['Correctly distinguishes a contract from shared implementation.','Recognizes Java single class inheritance.']]
suggestions=[['Mention that mutable keys can break hash-based lookup.','Include a short HashSet example.'],['Explain 1NF, 2NF and 3NF.','Discuss when denormalization can be useful.'],['Mention default and static interface methods.','Explain constructor and field restrictions.']]
feedback=['Clear and accurate explanation of the key contract. Add a practical example to demonstrate edge cases.','Good foundation, but explain the normal forms and dependency rules expected at intermediate difficulty.','Direct and accurate distinction. Add details about modern interfaces and abstract class constructors.']
weights=dict(clarity=.2,relevance=.25,correctness=.35,completeness=.2)
avg=lambda xs: round(statistics.mean(xs),2)
weighted=lambda s: round(sum(s[k]*v for k,v in weights.items()),2)
now=datetime.now(timezone.utc)
attempts=[]
def make_session(id,sc,day,difficulty,duration,assessments=None):
    s=[weighted(x) for x in sc]
    stamp=(now-timedelta(days=day)).isoformat()
    return dict(id=id,role=role,difficulty=difficulty,skills=skills,questionCount=3,answeredCount=3,status='completed',overallScore=avg(s),averageScores={k:avg([a[k] for a in sc]) for k in weights},skillPerformance=[dict(skill='Java',questionCount=2,averageScore=avg([s[0],s[2]])),dict(skill='DBMS',questionCount=1,averageScore=s[1])],durationSeconds=duration,sessionVersion='1.0.0',completedAt=stamp,createdAt=stamp,assessments=assessments or [])
history=[]
for i,(base,day,difficulty,duration) in enumerate([(58,8,'Beginner',300),(70,5,'Intermediate',285),(78,2,'Intermediate',245)]):
    sample_scores=[dict(clarity=base+6,relevance=base+7,correctness=base+4,completeness=base-3),dict(clarity=base,relevance=base+3,correctness=base-2,completeness=base-8),dict(clarity=base+4,relevance=base+7,correctness=base+2,completeness=base-2)]
    history.insert(0,make_session(f'demo-history-{i}',sample_scores,day,difficulty,duration))
def analytics():
    metric={k:avg([h['averageScores'][k] for h in history]) for k in weights}
    sp=[]
    for skill in skills:
        entries=[p for h in history for p in h['skillPerformance'] if p['skill']==skill]
        sp.append(dict(skill=skill,totalQuestions=sum(p['questionCount'] for p in entries),totalInterviews=len(entries),averageScore=round(sum(p['averageScore']*p['questionCount'] for p in entries)/sum(p['questionCount'] for p in entries),2)))
    sp.sort(key=lambda p:p['averageScore'],reverse=True)
    group=lambda key:[{key:v,'totalInterviews':len(sub),'averageScore':avg([h['overallScore'] for h in sub])} for v in sorted(set(h[key] for h in history)) for sub in [[h for h in history if h[key]==v]]]
    trend=[{**{k:h[k] for k in ('id','role','difficulty','completedAt')},'score':h['overallScore']} for h in reversed(history)]
    return dict(summary=dict(totalInterviews=len(history),averageScore=avg([h['overallScore'] for h in history]),bestScore=max(h['overallScore'] for h in history),totalQuestionsAnswered=sum(h['answeredCount'] for h in history),totalDurationSeconds=sum(h['durationSeconds'] for h in history)),averageScores=metric,performanceTrend=trend,skillPerformance=sp,difficultyPerformance=group('difficulty'),rolePerformance=group('role'),insights=dict(strongestSkill=sp[0],weakestSkill=sp[-1],weakestMetric={'metric':min(metric,key=metric.get),'averageScore':min(metric.values())}))
auth=False
calls=[]
def handler(route):
    global auth
    from urllib.parse import urlparse
    req=route.request; path=urlparse(req.url).path; method=req.method
    if not req.url.startswith(url+'/'):
        route.abort(); return
    if not path.startswith('/api/'):
        route.continue_(); return
    calls.append((method,path))
    code=200
    if path=='/api/auth/me': data={'user':user} if auth else {'message':'Unauthorized'}; code=200 if auth else 401
    elif path=='/api/auth/login': auth=True; data={'user':user}
    elif path=='/api/questions/generate':
        assert req.post_data_json['skills']==skills and req.post_data_json['question_count']==3
        data={'questions':questions}
    elif path=='/api/assessments':
        b=req.post_data_json; i=len(attempts); q=questions[i]
        assert b['answer']==answers[i] and b['question']==q['question']
        data=dict(id=f'demo-attempt-{i+1}',questionId=q['id'],skill=q['skill'],question=q['question'],answer=b['answer'],role=role,difficulty='Intermediate',wordCount=len(b['answer'].split()),overallScore=weighted(scores[i]),scores=scores[i],strengths=strengths[i],suggestions=suggestions[i],suggestion=suggestions[i][0],feedback=feedback[i],assessmentVersion='2.0.0',createdAt=now.isoformat())
        attempts.append(data); code=201
    elif path=='/api/sessions' and method=='POST':
        assert len(attempts)==3 and len(req.post_data_json['attempts'])==3
        data=make_session('demo-session-current',scores,0,'Intermediate',180,attempts); history.insert(0,data); code=201
    elif path=='/api/sessions': data={'sessions':history,'pagination':{'currentPage':1,'totalPages':1,'totalSessions':len(history),'hasPreviousPage':False,'hasNextPage':False}}
    elif path=='/api/analytics': data=analytics()
    else: data={'message':'Unexpected fixture endpoint'}; code=404
    route.fulfill(status=code,content_type='application/json',body=json.dumps(data))
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage','--no-proxy-server'])
    ctx=browser.new_context(viewport={'width':1440,'height':1000},device_scale_factor=1,locale='en-IN',timezone_id='Asia/Kolkata')
    page=ctx.new_page(); page.route('**/*',handler); page.set_default_timeout(12000)
    page.on('pageerror',lambda e:print('PAGE ERROR:',e,flush=True))
    def snap(name,full=False,scroll=None):
        page.wait_for_timeout(500)
        if scroll: page.locator(scroll).scroll_into_view_if_needed()
        else: page.evaluate('window.scrollTo(0,0)')
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT/f'{name}.png'),full_page=full,animations='disabled')
        print('captured',name,flush=True)
    btn=lambda name:page.get_by_role('button',name=name,exact=True)
    page.goto(url); btn('Start Practice Interview').wait_for()
    snap('01-home')
    btn('Start Practice Interview').click(); page.get_by_role('heading',name='Welcome back').wait_for()
    snap('02-login')
    page.get_by_label('Email address').fill(user['email']); page.get_by_label('Password',exact=True).fill('local-demo-fixture-only')
    page.get_by_role('button',name='Log In →').click()
    page.get_by_role('heading',name='Set up your mock interview').wait_for()
    btn('Java').click(); btn('DBMS').click()
    import re
    page.get_by_role('button',name=re.compile('^Intermediate')).click()
    page.get_by_role('button',name=re.compile(r'^3\s*Questions$')).click()
    snap('03-setup',True)
    page.get_by_role('button',name=re.compile('Generate Interview')).click()
    for i,q in enumerate(questions):
        page.get_by_text(q['question'],exact=True).wait_for()
        page.get_by_role('textbox',name='Your interview answer').fill(answers[i])
        if i==0: snap('04-interview')
        page.get_by_role('button',name=re.compile('Finish Interview' if i==2 else 'Submit & Next Question')).click()
    page.get_by_role('heading',name='Your Interview Results').wait_for()
    snap('05-results',True)
    page.locator('.result-question-toggle').first.click()
    page.get_by_role('heading',name='AI Assessment Feedback').wait_for()
    page.locator('.result-question-card').first.screenshot(path=str(OUT/'06-question-feedback.png'),animations='disabled')
    print('captured 06-question-feedback',flush=True)
    btn('Start New Interview').click(); btn('History').click(); page.get_by_role('heading',name='Interview History').wait_for()
    page.get_by_role('button',name=re.compile('View Results')).first.wait_for()
    snap('07-history',True)
    page.get_by_role('button',name=re.compile('Back to Home')).click(); btn('Analytics').click()
    page.get_by_role('heading',name='Performance Trend').wait_for(); page.wait_for_timeout(900)
    snap('08-analytics',True)
    print('calls',calls,'current score',history[0]['overallScore'],flush=True)
    browser.close()
server.shutdown()
