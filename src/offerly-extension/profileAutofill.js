/*
 * Offerly — Basic Information Autofill
 *
 * Replaces recognized basic text fields with saved profile values.
 * Never clears a field when the saved value is empty.
 * Attaches the default resume using the existing helper.
 */

(() => {
  const BASE = "https://cezdzqaayzlalspukapl.supabase.co";
  const KEY = "sb_publishable_IT1rTAKqu7oUP9oILUIyaQ_fm_DOAir";

  const button = document.getElementById("autofillBtn");
  const statusElement = document.getElementById("status");

  if (!button) return;

  button.textContent = "Autofill application";

  function setStatus(message) {
    if (statusElement) statusElement.textContent = message;
  }

  async function loadProfile() {
    const session = await getValidSession();

    if (!session?.user?.id || !session.access_token) {
      throw new Error("Please log in to Offerly first.");
    }

    const query = new URLSearchParams({
      select: "profile_data",
      user_id: `eq.${session.user.id}`,
      limit: "1",
    });

    const response = await fetch(
      `${BASE}/rest/v1/autofill_profiles?${query}`,
      {
        headers: {
          apikey: KEY,
          Authorization: `Bearer ${session.access_token}`,
        },
      }
    );

    if (!response.ok) {
      throw new Error(
        `Could not load your profile (${response.status}).`
      );
    }

    const rows = await response.json();
    const profile = rows[0]?.profile_data;

    if (
      !profile ||
      typeof profile !== "object" ||
      Array.isArray(profile)
    ) {
      throw new Error(
        "Add your information on Offerly’s profile page first."
      );
    }

    // Match the employer and title as a pair. Do not guess between concurrent roles.
    const jobs=Array.isArray(profile.experience)?profile.experience.filter(row=>row?.company||row?.jobTitle):[];
    const dated=jobs.map(row=>{
      const end=String(row.endDate||"").trim();
      const match=end.match(/^(0?[1-9]|1[0-2])\/(\d{4})$/);
      const order=/^(present|current)$/i.test(end)?Infinity:match?Number(match[2])*12+Number(match[1]):null;
      return {row,order};
    });
    const latest=dated.length===1?dated:dated.filter(item=>dated.every(other=>other.order!==null && item.order>=other.order));
    const recent=latest.length===1?latest[0].row:{};

    const educationEntries = Array.isArray(profile.education)
      ? profile.education.filter(entry =>
          entry &&
          typeof entry === "object" &&
          !Array.isArray(entry) &&
          String(entry.school || "").trim()
        )
      : [];

    // Multiple schools require explicit mapping to each entry.
    const education =
      educationEntries.length === 1 ? educationEntries[0] : {};

    return {
      firstName: profile.firstName,
      lastName: profile.lastName,
      preferredName: profile.preferredName,
      email: profile.email,
      phone: profile.phone,
      phoneCountry: profile.phoneCountry,
      addressLine1: profile.addressLine1,
      addressLine2: profile.addressLine2,
      city: profile.city,
      state: profile.state,
      country: profile.country,
      postalCode: profile.postalCode,
      linkedin: profile.linkedin,
      github: profile.github,
      website: profile.website,
      recentCompany:recent.company,
      recentTitle:recent.jobTitle,
      experience:jobs.slice(0,30).map(row=>({company:row.company,jobTitle:row.jobTitle})),
      skills:profile.skills,
      school: education.school,
      degreeType: education.degreeType,
      major: education.degree,
      graduationDate: education.endDate,
    };
  }

  async function fillBasicFields(profile,replace=false,expected) {
    const overwrite=replace===true&&/^[\w-]+\.wd\d+\.myworkdayjobs\.com$/.test(location.hostname);
    const blocked = () => (expected&&globalThis.offerlySubmission.identity(location.href)!==expected)||globalThis.offerlySubmission.signingIn(document);
    if (blocked()) return {paused:true};
    const pause = ms =>
      new Promise(resolve => setTimeout(resolve, ms));

    function normalize(value) {
      return String(value || "")
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .toLowerCase()
        .replace(/\b(required|optional)\b/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    }

    const values = {
      ...profile,
      today: [new Date().getFullYear(),String(new Date().getMonth()+1).padStart(2,"0"),String(new Date().getDate()).padStart(2,"0")].join("-"),
      fullName:
        profile.firstName && profile.lastName
          ? `${profile.firstName} ${profile.lastName}`
          : "",
    };

    const aliases = {
      today:["today s date","please enter today s date","enter today s date","current date"],
      recentCompany:["most recent employer","most recent company"],
      recentTitle:["most recent position title","most recent job title"],
      skills:["skills","list your skills"],
      firstName: [
        "first name", "legal first name", "given name",
        "firstname", "fname",
      ],
      lastName: [
        "last name", "legal last name", "family name",
        "surname", "lastname", "lname",
      ],
      fullName: [
        "full name", "legal name", "your name", "name", "please enter your name", "enter your name",
      ],
      preferredName: ["preferred name"],
      email: [
        "email", "email address", "e mail",
        "e mail address", "your email",
      ],
      phone: [
        "phone", "phone number", "mobile", "mobile number", "mobile phone number",
        "telephone", "telephone number",
      ],
      addressLine1: [
        "home address", "residential address", "current address", "home street address",
        "home address line 1", "residence address", "street address", "address", "address line 1",
        "address line one", "address 1",
        "street address line 1",
      ],
      addressLine2: [
        "home address line 2", "address line 2", "address line two", "address 2",
        "apartment", "apartment unit", "apartment suite",
        "apartment suite unit", "unit",
      ],
      city: ["city", "current city", "city of residence"],
      state: ["state", "province", "state province"],
      country: ["country", "country code", "country of residence"],
      postalCode: [
        "zip", "zip code", "postal code", "zip postal code",
      ],
      linkedin: [
        "linkedin", "linkedin url", "linkedin profile",
        "linkedin profile url",
      ],
      github: [
        "github", "github url", "github profile",
        "github profile url",
      ],
      website: [
        "website", "website url", "portfolio", "portfolio url",
        "personal website", "personal website url",
      ],
      school: [
        "school", "university", "college", "school name",
        "university name", "college university",
        "school university", "school or university",
      ],
      degreeType: ["degree", "degree type", "type of degree"],
      major: [
        "major", "field of study", "degree major", "area of study",
      ],
      graduationDate: [
        "graduation date", "expected graduation date",
        "graduation end date", "graduation date mm yyyy",
        "expected graduation date mm yyyy",
      ],
    };

    const names = {
      today:"Today's date",
      experienceCompany:"Work history company",
      recentCompany:"Most recent employer",
      recentTitle:"Most recent position",
      skills:"Skills",
      firstName: "First name",
      lastName: "Last name",
      fullName: "Full name",
      preferredName: "Preferred name",
      email: "Email",
      phone: "Phone",
      phoneCountry: "Phone country code",
      addressLine1: "Street address",
      addressLine2: "Apartment / unit",
      city: "City",
      state: "State",
      country: "Country",
      postalCode: "ZIP / postal code",
      linkedin: "LinkedIn",
      github: "GitHub",
      website: "Website",
      school: "School",
      degreeType: "Degree",
      major: "Major",
      graduationDate: "Graduation date",
    };

    const autocompleteKeys = {
      "given-name": "firstName",
      "family-name": "lastName",
      name: "fullName",
      email: "email",
      tel: "phone",
      "street-address": "addressLine1",
      "address-line1": "addressLine1",
      "address-line2": "addressLine2",
      "address-level2": "city",
      "address-level1": "state",
      "country-name": "country",
      "postal-code": "postalCode",
    };

    const educationKeys = new Set([
      "school", "degreeType", "major", "graduationDate",
    ]);

    function matchAlias(value) {
      const label = normalize(value)
        .replace(/^linked in\b/, "linkedin")
        .replace(/^git hub\b/, "github");

      return Object.keys(aliases).find(key =>
        aliases[key].includes(label)
      ) || null;
    }

    function fieldKey(input) {
      const labels = Array.from(
        input.labels || [],
        label => label.textContent
      );

      for (
        const id of (
          input.getAttribute("aria-labelledby") || ""
        ).split(/\s+/)
      ) {
        if (id) {
          labels.push(document.getElementById(id)?.textContent);
        }
      }

      labels.push(input.getAttribute("aria-label"));

      const context=[...labels,input.closest("fieldset")?.querySelector("legend")?.textContent,input.name,input.id].join(" ");
      if(/citizen|nationality|birth|authoriz|disability|veteran|sponsor|ethnic|racial|gender|passport|visa|eligible|consent|emergency.contact|reference.name|salary/i.test(context))return null;
      const hint = (input.getAttribute("autocomplete") || "").trim().toLowerCase().split(/\s+/).pop();
      const addressHint = ["street-address","address-line1","address-line2"].includes(hint);
      const otherAddress = /\b(employer|company|office|business|school|university|reference|emergency|previous|former|supervisor|referee|work|billing|shipping)\b/i.test(normalize(context));
      const meaningfulLabels = labels.filter(value =>
        String(value || "").trim()
      );

      if (meaningfulLabels.length) {
        const matches = [
          ...new Set(meaningfulLabels.map(matchAlias).filter(Boolean)),
        ];

        if (matches.some(key=>key.startsWith("addressLine")) && otherAddress) return null;
        if (addressHint) {
          if (otherAddress || matches.some(key=>key!==autocompleteKeys[hint])) return null;
          if (!matches.length && meaningfulLabels.some(text=>
            /^(your |enter (your )?)?(current |home |residential )?(street address|address|street)( line (1|2|one|two))?( please)?$/.test(normalize(text))
          )) return autocompleteKeys[hint];
        }
        // Conflicting labels are too ambiguous to overwrite.
        return matches.length === 1 ? matches[0] : null;
      }

      if (addressHint && otherAddress) return null;
      if (autocompleteKeys[hint]) return autocompleteKeys[hint];

      for (const candidate of [
        input.name,
        input.id,
        input.getAttribute("placeholder"),
      ]) {
        const key = matchAlias(candidate);
        if (key) return key;
      }

      return null;
    }

    function editable(input) {
      const style = getComputedStyle(input);

      return (
        input.isConnected &&
        ["text", "email", "tel", "url","textarea","date"].includes(input.type) &&
        !input.disabled &&
        !input.readOnly &&
        !input.closest("[aria-hidden='true'], [inert]") &&
        !input.closest("[role='combobox']") &&
        input.getAttribute("role") !== "combobox" &&
        !input.getAttribute("aria-autocomplete") &&
        !input.getAttribute("aria-haspopup") &&
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        input.getClientRects().length > 0
      );
    }

    function workHistoryCompany(input) {
      if(!/^[\w-]+\.wd\d+\.myworkdayjobs\.com$/.test(location.hostname))return "";
      const labelFor=node=>{
        const labels=[...Array.from(node.labels||[],x=>x.textContent),node.getAttribute("aria-label"),
          ...(node.getAttribute("aria-labelledby")||"").split(/\s+/).map(id=>document.getElementById(id)?.textContent)];
        return labels.map(normalize).filter(Boolean);
      };
      if(!labelFor(input).some(x=>/^(company|company name|employer|employer name)$/.test(x)))return "";
      for(let scope=input.parentElement;scope&&!scope.matches("form,main,body");scope=scope.parentElement){
        const inputs=[...scope.querySelectorAll("input")].filter(editable);
        const companies=inputs.filter(node=>labelFor(node).some(x=>/^(company|company name|employer|employer name)$/.test(x)));
        const titles=inputs.filter(node=>labelFor(node).some(x=>/^(job title|position title)$/.test(x)));
        if(companies.length>1||titles.length>1)return "";
        if(companies.length!==1||titles.length!==1)continue;
        if(!/\bwork (?:experience|history)\b/i.test(scope.textContent)&&
          !scope.matches('[data-automation-id^="workExperience"],[data-automation-id^="workHistory"]'))continue;
        const title=normalize(titles[0].value);
        if(!title)return "";
        const matches=(Array.isArray(profile.experience)?profile.experience:[])
          .filter(row=>normalize(row.jobTitle)===title&&typeof row.company==="string"&&row.company.trim());
        return matches.length===1?matches[0].company.trim():"";
      }
      return "";
    }

    function collectCandidates() {
      const candidates = [];

      for (const input of document.querySelectorAll("input,textarea")) {
        if (!editable(input)) continue;

        const company=input.value||input===document.activeElement?"":workHistoryCompany(input);
        const key = company?"experienceCompany":fieldKey(input);
        if(input.type==="textarea" && !["addressLine1","skills","fullName"].includes(key))continue;
        if(input.type==="date" && key!=="today")continue;
        if(key==="today" && input.type!=="date")continue;
        const rawValue = company|| (key ? values[key] : null);

        if (
          typeof rawValue !== "string" &&
          typeof rawValue !== "number"
        ) {
          continue;
        }

        const value = String(rawValue).trim();

        if (
          !value ||
          (input.hasAttribute("maxlength") && input.maxLength >= 0 && value.length > input.maxLength)
        ) {
          continue;
        }

        if (key === "graduationDate") {
          if (!/^(0[1-9]|1[0-2])\/\d{4}$/.test(value)) {
            continue;
          }

          const hints = [
            input.placeholder,
            input.getAttribute("aria-label"),
            ...Array.from(
              input.labels || [],
              label => label.textContent
            ),
          ].filter(Boolean).join(" ");

          if (
            /yyyy[\s/-]*mm|mm[\s/-]*dd|dd[\s/-]*mm|month name/i
              .test(hints)
          ) {
            continue;
          }
        }

        candidates.push({ input, key, value });
      }

      return candidates.filter(candidate =>
        !educationKeys.has(candidate.key) ||
        candidates.filter(item => item.key === candidate.key)
          .length === 1
      );
    }

    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set;

    if (!setter) {
      return {
        filled: 0,
        filledFields: [],
        message: "Unable to update fields on this page.",
      };
    }

    // Country changes can replace the address fields. Read them after dependent menus settle.
    const extra=await globalThis.offerlyControls.fill(values,fieldKey,blocked,overwrite);
    if(blocked())return {paused:true};
    const changed = [];

    // Re-scan after each change because frameworks may replace inputs.
    const initialCount = collectCandidates().length;

    for (let index = 0; index < initialCount; index++) {
      const candidate = collectCandidates().find(item =>
        !changed.some(previous =>
          previous.input === item.input ||
          (
            previous.key === item.key &&
            previous.id &&
            previous.id === item.input.id
          )
        ) &&
        (item.input.value === "" || (overwrite&&item.input.value!==item.value&&item.input!==document.activeElement))
      );

      if (!candidate) break;

      const { input, key, value } = candidate;

      if (blocked()) return {paused:true};
      if (!editable(input) || (!overwrite&&input.value)) continue;
      const previous=input.value;

      try {
        const write=input.type==="textarea"
          ? Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set : setter;
        write.call(input, value);

        input.dispatchEvent(
          new Event("input", { bubbles: true, composed: true })
        );

        input.dispatchEvent(
          new Event("change", { bubbles: true, composed: true })
        );

        changed.push({
          input,
          previous,
          id: input.id,
          key,
          value,
        });

        await pause(32);
      } catch {
        // Continue with other supported fields.
      }
    }

    await pause(120);

    const finalCandidates = collectCandidates();
    const confirmed = changed.filter(item => {
      if (item.input.isConnected) {
        return item.input.value === item.value;
      }

      // A replaced input needs an exact ID match for verification.
      return item.id && finalCandidates.some(candidate =>
        candidate.input.id === item.id &&
        candidate.key === item.key &&
        candidate.input.value === item.value
      );
    });

    confirmed.push(...extra.changed);
    for (let i=confirmed.length-1;i>=0;i--) {
      const item=confirmed[i];
      if(!item.input.isConnected && item.id) {
        const replacement=document.getElementById(item.id);
        if(replacement && (fieldKey(replacement)===item.key||item.key==="experienceCompany"&&workHistoryCompany(replacement)===item.value))item.input=replacement;
      }
      if(!item.input.isConnected || (!item.manualUndo && item.input.value!==item.value))confirmed.splice(i,1);
    }
    const controls = [...document.querySelectorAll("input:not([type=hidden]),select,textarea,[role=combobox],[aria-haspopup=listbox],button[type=button][data-automation-id=selectWidget],button[type=button][name]")].filter(
      node=>node.getClientRects().length && !node.disabled && (!["submit","button","reset"].includes(node.type)||node.getAttribute("aria-haspopup")==="listbox"||globalThis.offerlyControls.question(node))
    );
    const missing=node=>{
      if(globalThis.offerlyControls.question(node)&&globalThis.offerlyControls.selected(node))return false;
      const required=node.required || node.getAttribute("aria-required")==="true";
      if (!required || (node.matches("input[role=combobox]") && globalThis.offerlyControls.selected(node))) return false;
      if (node.type==="radio"||node.type==="checkbox")return !node.checked && node.validity?.valueMissing;
      return !String(node.value||"").trim();
    };
    const {question,choose,selected}=globalThis.offerlyControls;
    const review = controls.filter(node=>!confirmed.some(item=>item.input===node) &&
      (!selected(node)&&question(node) || extra.attempted.has(node) || missing(node) || ["radio","checkbox"].includes(node.type)));
    const actions = [...confirmed.map(item=>({...item,label:names[item.key] || item.key})),
      ...review.map(input=>({input,question:!selected(input)?question(input):"",label:(missing(input)?"Required · ":"Review · ")+
        String(input.getAttribute("aria-label")||input.labels?.[0]?.textContent||input.closest("fieldset")?.querySelector("legend")?.textContent||input.name||input.type||"Question").trim().slice(0,85)}))];
    const run=String(performance.now());
    let applying=false;
    globalThis.offerlyAnswer=async(token,index,title,value)=>{
      const item=actions[index];
      if(token!==run||!title||item?.question!==title||question(item.input)!==title||!["Yes","No"].includes(value))return false;
      if(applying)return false;
      applying=true;
      try{return !!await choose(item.input,value,blocked);}
      finally{applying=false;}
    };
    globalThis.offerlyFieldActions = (index,undo) => {
      const item=actions[index];
      if (!item?.input.isConnected || blocked()) return false;
      if (!undo) { item.input.focus(); item.input.scrollIntoView({block:"center"}); return true; }
      if (!item.value || item.input.value!==item.value) return false;
      item.input.value=item.previous??"";
      for (const type of ["input","change"]) item.input.dispatchEvent(new Event(type,{bubbles:true}));
      return true;
    };
    return {
      questionStep:actions.some(item=>item.question)&&!document.querySelector('input[type=file]'),
      run,questions:actions.map(item=>item.question||""),
      actions:actions.map(item=>item.label),
      undoable:actions.map(item=>!!item.value && !item.manualUndo),
      missing:review.filter(missing).length,
      review:review.length,skipped:Math.max(0,controls.length-actions.length),
      filled: confirmed.length,
      filledFields: [
        ...new Set(confirmed.map(item => names[item.key] || item.key)),
      ],
      message: confirmed.length
        ? `${confirmed.length} basic fields updated from your saved profile.`
        : "No matching text fields needed an update.",
    };
  }

  async function fillPage(guide=null) {
    if (button.disabled) return;

    button.disabled = true;

    document.getElementById("offerlyQuestionReview")?.remove();

    const resultsPanel = document.getElementById("fillResults");
    const fieldsList = document.getElementById("filledFields");
    const countLabel = document.getElementById("fillCount");

    if (resultsPanel) resultsPanel.hidden = true;
    if (fieldsList) fieldsList.replaceChildren();

    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (
        !tab?.id ||
        !/^https?:\/\//i.test(tab.url || "")
      ) {
        throw new Error("Open a job application webpage first.");
      }

      if(guide&&(guide.tabId!==tab.id||globalThis.offerlySubmission.identity(tab.url)!==guide.identity||
        (await getValidSession()).user.id!==guide.owner))return;
      const [frame] = await chrome.scripting.executeScript({
        target:{tabId:tab.id}, files:["submission.js","controls.js"]
      });
      if(guide&&frame.documentId!==guide.documentId)return;
      const target = {tabId:tab.id, documentIds:[frame.documentId]};
      const ensureForm = async () => {
        const [check] = await chrome.scripting.executeScript({
          target, func: () => globalThis.offerlySubmission.signingIn(document)
        });
        if (check.result !== false) throw new Error("Finish signing in on this site");
      };
      setStatus("Loading your saved information...");
      await ensureForm();
      const profile=await loadProfile();
      const override=document.getElementById("phoneOverride")?.value.trim();
      if(override)profile.phoneCountry=override;

      if(guide&&(!guide.active()||(await getValidSession()).user.id!==guide.owner))return;
      setStatus("Updating basic information...");

      const results = await chrome.scripting.executeScript({
        target,
        world: "ISOLATED",
        func: fillBasicFields,
        args: [profile,!!document.getElementById("replaceWorkday")?.checked,guide?.identity??null],
      });

      const result = results?.[0]?.result;

      if (result?.paused) throw new Error("Finish signing in on this site");
      await ensureForm();
      if (!result) {
        throw new Error("Could not read the autofill result.");
      }

      if (resultsPanel && fieldsList && countLabel) {
        let group="";
        let reviewRemaining=result.review||0;
        let requiredRemaining=result.missing||0;
        const updateCount=()=>{
          countLabel.textContent=`${result.filled||0} filled · ${reviewRemaining} need review · ${requiredRemaining} unanswered required`;
        };
        updateCount();
        for (const [index,label] of (result.actions || []).entries()) {
          const kind=index<(result.filled||0)?"filled":"review";
          if(kind!==group){
            group=kind;
            const heading=document.createElement("li");
            heading.className="review-group-heading";
            heading.textContent=kind==="filled"?`Filled (${result.filled})`:`Needs your review (${result.review})`;
            fieldsList.appendChild(heading);
          }
          const item = document.createElement("li");
          item.className=kind==="filled"?"field-filled":"field-review";
          const labelText=document.createElement("span");
          labelText.textContent=label;
          item.append(labelText);
          for (const undo of result.undoable[index] ? [false,true] : [false]) {
            const control=document.createElement("button");
            control.type="button";
            control.textContent=undo ? "Undo" : "Jump to field";
            control.setAttribute("aria-label",undo?`Undo ${label}`:`Jump to ${label}`);
            control.onclick=async()=>{
              const result=await chrome.scripting.executeScript({
                target,func:(i,u)=>globalThis.offerlyFieldActions?.(i,u),args:[index,undo]
              }).catch(()=>[]);
              if (!result[0]?.result) setStatus("The field changed. Review it on the form.");
              else if (undo) control.disabled=true;
            };
            item.append(control);
          }
          const title=result.questions?.[index];
          if(title){
            item.firstChild.textContent=title+" ";
            for(const answer of ["Yes","No"]){
              const choice=document.createElement("button");
              choice.type="button";
              choice.textContent="Apply "+answer;
              choice.onclick=async()=>{
                const buttons=item.querySelectorAll("button");
                buttons.forEach(b=>b.disabled=true);
                const [reply]=await chrome.scripting.executeScript({
                  target,func:(...args)=>globalThis.offerlyAnswer?.(...args),
                  args:[result.run,index,title,answer]
                }).catch(()=>[]);
                if(reply?.result){
                  item.textContent=title+" · "+answer+" applied";
                  item.className="field-filled";
                  reviewRemaining=Math.max(0,reviewRemaining-1);
                  if(label.startsWith("Required · "))requiredRemaining=Math.max(0,requiredRemaining-1);
                  updateCount();
                } else {
                  buttons.forEach(b=>b.disabled=false);
                  setStatus("Couldn’t verify this answer. Check the dropdown on the form.");
                }
              };
              item.append(choice);
            }
          }
          fieldsList.appendChild(item);
        }
        countLabel.textContent = (result.filled||0)+" filled · "+(result.review||0)+" need review · "+(result.skipped||0)+" skipped · "+(result.missing||0)+" unanswered required";
        resultsPanel.hidden = false;

        if (!result.actions?.length) {
          const item = document.createElement("li");
          item.textContent = "No matching fields needed an update.";
          fieldsList.appendChild(item);
        }
      }

      let resumeMessage =
        "Résumé helper did not load. Reopen the side panel.";

      if(result.questionStep){
        resumeMessage="Choose each answer in Review fields.";
        resultsPanel?.scrollIntoView?.({block:"start"});
      } else if (
        typeof window.offerlyAttachDefaultResume === "function"
      ) {
        try {
          resumeMessage =
            await window.offerlyAttachDefaultResume(tab.id,frame.documentId);
        } catch (error) {
          resumeMessage =
            `Résumé could not be attached: ${error.message}`;
        }
      }

      setStatus([
        result.message,
        resumeMessage,
        "Review the application before submitting.",
      ].filter(Boolean).join(" "));
    } catch (error) {


      setStatus(
        error.message || "Could not fill this application."
      );
    } finally {
      button.disabled = false;
    }
  }
  button.addEventListener("click",()=>fillPage());
  window.offerlyFillPage=fillPage;
})();
