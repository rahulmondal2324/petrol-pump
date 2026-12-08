import {test} from 'node:test';
import assert from 'node:assert/strict';
import {finishOperation,registerOperation,operationProgress,isWorkspacePath} from '../lib/loading-state.ts';

test('loader registry retains concurrent work and only ends the matching operation',()=>{
 const a={id:'save',message:'Saving changes...'},b={id:'export',message:'Preparing your PDF report...'};
 let operations=registerOperation([],a);operations=registerOperation(operations,b);
 assert.equal(operations.length,2);assert.deepEqual(finishOperation(operations,'missing'),operations);
 operations=finishOperation(operations,'save');assert.deepEqual(operations,[b]);
 assert.deepEqual(finishOperation(operations,'export'),[]);
});
test('updates preserve unique operation identity and measured progress',()=>{
 const a={id:'a',message:'Uploading images...'},b={id:'b',message:'Preparing your Excel file...'};
 let operations=registerOperation(registerOperation([],a),b);
 operations=registerOperation(operations,{...a,progress:25});assert.equal(operations.length,2);assert.equal(operations[0].progress,25);
 assert.equal(registerOperation(operations,b),operations);
 assert.equal(operationProgress(150,200),75);assert.equal(operationProgress(200,200),100);assert.equal(operationProgress(20,0),undefined);assert.equal(operationProgress(201,200),undefined);
});

test('bootstrap routes exclude the public site and similarly named public paths',()=>{
 assert.equal(isWorkspacePath('/admin'),true);assert.equal(isWorkspacePath('/admin/reports'),true);assert.equal(isWorkspacePath('/staff'),true);assert.equal(isWorkspacePath('/record/123'),true);assert.equal(isWorkspacePath('/login'),true);assert.equal(isWorkspacePath('/forgot-password'),true);assert.equal(isWorkspacePath('/reset-password'),true);assert.equal(isWorkspacePath('/'),false);assert.equal(isWorkspacePath('/stations'),false);assert.equal(isWorkspacePath('/administrator'),false);
});
