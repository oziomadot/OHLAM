import React,{useCallback,useState} from "react";
import {ActivityIndicator,Alert,Platform,ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import {router,useFocusEffect} from "expo-router";
import API from "@/src/services/api";
import {useAuth} from "@/context/AuthContext";

type Item={department:string;verification_service_id:number|null;engagement_type:string;id:number;title:string;description:string;requirements:string;status:string;service_id:number;state_id:number;area_id:number|null;service_name:string;state_name:string;area_name:string|null;closes_at:string|null};
type Option={id:number;name:string};
const formatClosingDate=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const minimumClosingDate=()=>{const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()+1);return date;};
const parseClosingDate=(value:string)=>{
 const match=/^([0-9]{4})-([0-9]{2})-([0-9]{2})(?:$|[T ])/.exec(value);
 if(!match)return null;
 const date=new Date(Number(match[1]),Number(match[2])-1,Number(match[3]));
 return formatClosingDate(date)===match.slice(1).join("-")?date:null;
};
export default function VerificationVacancies(){
 const {isAuthenticated,loading:authLoading}=useAuth();
 const [permitted,setPermitted]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
 const [items,setItems]=useState<Item[]>([]),[services,setServices]=useState<Option[]>([]),[states,setStates]=useState<Option[]>([]),[areas,setAreas]=useState<Option[]>([]);
 const [department,setDepartment]=useState("verification"),[engagement,setEngagement]=useState("assignment_based");
 const [service,setService]=useState<number|null>(null),[state,setState]=useState<number|null>(null),[area,setArea]=useState<number|null>(null),[picker,setPicker]=useState("");
 const [title,setTitle]=useState(""),[description,setDescription]=useState(""),[requirements,setRequirements]=useState(""),[closing,setClosing]=useState("");
 const [showClosingPicker,setShowClosingPicker]=useState(false);
 const [editing,setEditing]=useState<number|null>(null);
 const refresh=useCallback(async()=>{
  const response=await API.get("/management/recruitment/vacancies");
  setItems(response.data?.data??[]);
 },[]);
 useFocusEffect(useCallback(()=>{let live=true;if(authLoading)return;
  if(!isAuthenticated){router.replace("/auth/LoginScreen");return;}
  (async()=>{try{
   const access=await API.get("/management/access");
   if(!(access.data?.permissions??[]).includes("verification.quotes.prepare"))return;
   if(!live)return;setPermitted(true);
   const [v,s,l]=await Promise.all([
    API.get("/management/recruitment/vacancies"),
    API.get("/management/verification/configuration/services"),
    API.getPropertyDropdowns()
   ]);
   if(live){setItems(v.data?.data??[]);setServices(s.data?.data??[]);setStates(l.data?.data?.states??[]);}
  }catch(e:any){if(live)Alert.alert("Load failed",e?.response?.data?.message??"Unable to load vacancy management.");}
  finally{if(live)setLoading(false);}})();
  return()=>{live=false};
 },[authLoading,isAuthenticated]));
 const chooseState=async(id:number)=>{setState(id);setArea(null);setPicker("");
  try{const r=await API.getPropertyArea(id);setAreas(r.data?.data?.areas??r.data?.data??[]);}
  catch{setAreas([]);}
 };
 const save=async()=>{
  if((department==="verification"&&!service)||!title.trim()||!description.trim()||!requirements.trim()){Alert.alert("Missing information","Provide a title, description and requirements. Verification vacancies also need a service.");return;}
  if(closing&&(!parseClosingDate(closing)||closing<formatClosingDate(minimumClosingDate()))){Alert.alert("Invalid closing date","Choose a future closing date or clear it for ongoing recruitment.");return;}
  setBusy(true);
  try{
   const fields={department,verification_service_id:department==="verification"?service:null,engagement_type:engagement,state_id:state,area_id:area,title:title.trim(),description:description.trim(),requirements:requirements.trim(),closes_at:closing.trim()||null};
   if(editing)await API.patch(`/management/recruitment/vacancies/${editing}`,fields);
   else await API.post("/management/recruitment/vacancies",{...fields,});
   Alert.alert("Draft saved","You can review the vacancy and publish it when recruitment is ready.");
   setEditing(null);setTitle("");setDescription("");setRequirements("");setClosing("");
   await refresh();
  }catch(e:any){Alert.alert("Cannot save",Object.values(e?.response?.data?.errors??{}).flat().join("\n")||e?.response?.data?.message||"Please try again.");}
  finally{setBusy(false);}
 };
 const transition=(item:Item,action:"publish"|"close")=>{
  Alert.alert(action==="publish"?"Publish vacancy?":"Close vacancy?",action==="publish"?"This advert will become publicly visible and accept applications.":"This vacancy will stop accepting applications.",[
   {text:"Cancel",style:"cancel"},{text:"Confirm",onPress:async()=>{try{
    await API.post(`/management/recruitment/vacancies/${item.id}/transition`,{action});await refresh();
   }catch(e:any){Alert.alert("Action failed",e?.response?.data?.message||"Please retry.");}}}
  ]);
 };
 const selector=(name:string,options:Option[],id:number|null,onPick:(x:number)=>void)=> <View style={styles.field}>
  <Text style={styles.label}>{name}</Text><TouchableOpacity style={styles.input} onPress={()=>setPicker(picker===name?"":name)}><Text>{options.find(o=>o.id===id)?.name??"Select "+name}</Text></TouchableOpacity>
  {picker===name&&<ScrollView nestedScrollEnabled style={styles.choices}>{options.map(o=><TouchableOpacity key={o.id} style={styles.choice} onPress={()=>{onPick(o.id);setPicker("");}}><Text>{o.name}</Text></TouchableOpacity>)}</ScrollView>}
 </View>;
 if(loading||authLoading)return <View style={styles.center}><ActivityIndicator/></View>;
 if(!permitted)return <View style={styles.center}><Text>Admin access required.</Text></View>;
 return <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
  <TouchableOpacity onPress={()=>router.back()}><Text style={styles.link}>← Admin dashboard</Text></TouchableOpacity>
  <Text style={styles.title}>OHLAM recruitment</Text>
  <Text style={styles.muted}>Create and manage vacancies for any OHLAM department. Verification vacancies also specify a verification service.</Text>
  <Text style={styles.heading}>{editing?"Edit draft vacancy":"Create vacancy"}</Text>
  <Text style={styles.label}>Department</Text>
  <View style={styles.actions}>{["verification","operations","customer_support","marketing","technology","finance","administration","other"].map(d=><TouchableOpacity key={d} onPress={()=>setDepartment(d)} style={[styles.choice,department===d&&{backgroundColor:"#d7ecfa"}]}><Text>{d.replace(/_/g," ")}</Text></TouchableOpacity>)}</View>
  {department==="verification"&&selector("Verification service",services,service,setService)}
  <Text style={styles.label}>Engagement type</Text>
  <View style={styles.actions}>{["assignment_based","part_time","full_time","contract","internship"].map(d=><TouchableOpacity key={d} style={[styles.choice,engagement===d&&{backgroundColor:"#d7ecfa"}]} onPress={()=>setEngagement(d)}><Text>{d.replace(/_/g," ")}</Text></TouchableOpacity>)}</View>
  {selector("State",states,state,id=>{void chooseState(id);})}
  {selector("LGA (optional, statewide role)",areas,area,setArea)}
  {area!==null&&<TouchableOpacity onPress={()=>setArea(null)}><Text style={styles.link}>Clear LGA</Text></TouchableOpacity>}
  <Text style={styles.label}>Job title *</Text>
  <TextInput accessibilityLabel="Job title" style={styles.input} placeholder="e.g. Property Verification Officer" value={title} onChangeText={setTitle} maxLength={160}/>
  <Text style={styles.label}>Job description and responsibilities *</Text>
  <TextInput accessibilityLabel="Job description and responsibilities" style={[styles.input,styles.multi]} placeholder="Describe the duties, location and contract terms" value={description} onChangeText={setDescription} multiline maxLength={10000}/>
  <Text style={styles.label}>Applicant qualifications and requirements *</Text>
  <TextInput accessibilityLabel="Applicant qualifications and requirements" style={[styles.input,styles.multi]} placeholder="List qualifications, experience and tools required" value={requirements} onChangeText={setRequirements} multiline maxLength={10000}/>
  <Text style={styles.label}>Application closing date (optional)</Text>
  <TouchableOpacity accessibilityRole="button" accessibilityLabel="Choose application closing date" style={styles.input} disabled={busy} onPress={()=>setShowClosingPicker(true)}>
   <Text style={{color:"#1b3449"}}>{closing?closing.split("-").reverse().join("-"):"Select closing date"}</Text>
  </TouchableOpacity>
  {showClosingPicker&&<View>
   <DateTimePicker value={parseClosingDate(closing)&&closing>=formatClosingDate(minimumClosingDate())?parseClosingDate(closing)!:minimumClosingDate()} mode="date" display={Platform.OS==="ios"?"spinner":"default"} minimumDate={minimumClosingDate()}
    onChange={(event,date)=>{if(Platform.OS!=="ios"||event.type==="dismissed")setShowClosingPicker(false);if(event.type==="set"&&date)setClosing(formatClosingDate(date));}}/>
   {Platform.OS==="ios"&&<TouchableOpacity accessibilityRole="button" onPress={()=>setShowClosingPicker(false)}><Text style={styles.link}>Done</Text></TouchableOpacity>}
  </View>}
  {!!closing&&<TouchableOpacity accessibilityRole="button" onPress={()=>{setClosing("");setShowClosingPicker(false);}}><Text style={styles.link}>Clear closing date</Text></TouchableOpacity>}
  <Text style={styles.muted}>Fields marked * are required. Leave the closing date empty if recruitment is ongoing.</Text>
  <TouchableOpacity disabled={busy} style={styles.primary} onPress={()=>void save()}><Text style={styles.white}>{busy?"Saving...":editing?"Update draft":"Save draft vacancy"}</Text></TouchableOpacity>
  <Text style={styles.heading}>Vacancy register</Text>
  {items.map(x=><View style={styles.card} key={x.id}>
    <Text style={styles.name}>{x.title}</Text>
    <Text style={styles.muted}>{x.department.replace(/_/g," ")} · {x.engagement_type.replace(/_/g," ")} · {x.state_id ? `State #${x.state_id}` : "Remote/unspecified"}</Text>
    <Text style={styles.muted}>Status: {x.status}</Text>
    <View style={styles.actions}>
     {x.status==="draft"&&<><TouchableOpacity onPress={()=>{setEditing(x.id);setDepartment(x.department);setEngagement(x.engagement_type);setService(x.verification_service_id);void chooseState(x.state_id);setArea(x.area_id);setTitle(x.title);setDescription(x.description);setRequirements(x.requirements);setShowClosingPicker(false);const date=parseClosingDate(x.closes_at??"");setClosing(date?formatClosingDate(date):"");}}><Text style={styles.link}>Edit</Text></TouchableOpacity><TouchableOpacity onPress={()=>transition(x,"publish")}><Text style={styles.link}>Publish</Text></TouchableOpacity></>}
     {x.status==="published"&&<TouchableOpacity onPress={()=>transition(x,"close")}><Text style={styles.danger}>Close applications</Text></TouchableOpacity>}
    </View>
  </View>)}
  {!items.length&&<Text style={styles.muted}>No vacancies created yet.</Text>}
 </ScrollView>;
}
const styles=StyleSheet.create({page:{flex:1,backgroundColor:"#f7faff"},content:{padding:20,paddingBottom:75,gap:12},center:{flex:1,justifyContent:"center",alignItems:"center"},title:{fontSize:25,fontWeight:"900",color:"#17384f"},heading:{fontSize:19,fontWeight:"800",color:"#17384f",marginTop:10},muted:{color:"#566c7e",lineHeight:21},label:{fontWeight:"700",color:"#243f53"},field:{gap:7},input:{backgroundColor:"#fff",borderWidth:1,borderColor:"#cad9e5",padding:13,borderRadius:11,color:"#1b3449"},multi:{minHeight:85,textAlignVertical:"top"},choices:{maxHeight:190,backgroundColor:"#fff",borderWidth:1,borderColor:"#ccdce8"},choice:{padding:12,borderBottomWidth:1,borderBottomColor:"#e8eef4"},primary:{backgroundColor:"#176A9C",padding:16,alignItems:"center",borderRadius:11},white:{color:"#fff",fontWeight:"800"},link:{fontWeight:"800",color:"#176A9C"},danger:{fontWeight:"800",color:"#a52820"},card:{backgroundColor:"#fff",borderRadius:12,borderWidth:1,borderColor:"#dce8f1",padding:14,gap:8},name:{fontSize:16,fontWeight:"800",color:"#193b51"},actions:{flexDirection:"row",gap:8,paddingTop:8,flexWrap:"wrap"}});
